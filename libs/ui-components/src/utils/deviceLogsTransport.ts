import { type DeviceLogFailure, isCapabilityUnsupported } from './deviceLogsApi';

/**
 * First agent release that answers log sessions. The service refuses an older one before it
 * reaches the device, so the UI applies the same cutoff when it decides which transport to use.
 */
export const MINIMUM_LOGS_AGENT_VERSION = { major: 1, minor: 5 };

export enum DeviceLogsAgentCapability {
  /** The device reported a version from the supported line. */
  SUPPORTED = 'supported',
  /** The device reported a version from a line that predates log retrieval. */
  UNSUPPORTED = 'unsupported',
  /** The device has not said, or said something this release cannot read. */
  UNKNOWN = 'unknown',
}

export enum DeviceLogsTransport {
  /** The device logs API. */
  REST = 'rest',
  /** The console session the Logs tab used before the API existed. */
  CONSOLE = 'console',
  /** Neither grant is held, so nothing can be retrieved. */
  NONE = 'none',
}

export type DeviceLogsGrants = {
  /** `get` on `devices/logs`. */
  canGetDeviceLogs: boolean;
  /** `get` on `devices/console`. */
  canGetDeviceConsole: boolean;
};

const DOTTED_TRI_PATTERN = /^(\d+)\.(\d+)\.(\d+)$/;
const IDENTIFIER_PATTERN = /^[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*$/;

const splitOff = (value: string, delimiter: string): { head: string; tail: string | undefined } => {
  const at = value.indexOf(delimiter);
  return at === -1
    ? { head: value, tail: undefined }
    : { head: value.slice(0, at), tail: value.slice(at + delimiter.length) };
};

/**
 * Reads the major and minor of a reported agent version. Only those two are compared: ordering a
 * release candidate below its own release would refuse an agent that does implement the feature,
 * so `1.5.0-rc1` counts as 1.5. Build metadata and a pre-release suffix are accepted, and a tag
 * spelled with major and minor alone is still a version.
 */
const parseDottedTri = (version: string): { major: number; minor: number } | undefined => {
  const withoutMetadata = splitOff(version, '+');
  const withoutPreRelease = splitOff(withoutMetadata.head, '-');
  for (const identifier of [withoutMetadata.tail, withoutPreRelease.tail]) {
    if (identifier !== undefined && identifier !== '' && !IDENTIFIER_PATTERN.test(identifier)) {
      return undefined;
    }
  }
  const matched = DOTTED_TRI_PATTERN.exec(withoutPreRelease.head);
  if (!matched) {
    return undefined;
  }
  return { major: Number(matched[1]), minor: Number(matched[2]) };
};

export const parseAgentVersion = (reported: string | undefined): { major: number; minor: number } | undefined => {
  // A version tag may be prefixed, as in "v1.5.0"; everything before the first digit is noise.
  const trimmed = (reported ?? '').trim().replace(/^[^0-9]+/, '');
  if (trimmed === '') {
    return undefined;
  }
  return parseDottedTri(trimmed) ?? parseDottedTri(`${trimmed}.0`);
};

/**
 * Judges only the version the device reported. Whether the device is currently reachable is
 * deliberately not consulted: a device that is merely offline is unreachable, not incapable.
 * An absence of information is never a verdict, so an unreadable version stays unknown.
 */
export const getDeviceLogsAgentCapability = (agentVersion: string | undefined): DeviceLogsAgentCapability => {
  const version = parseAgentVersion(agentVersion);
  if (!version) {
    return DeviceLogsAgentCapability.UNKNOWN;
  }
  if (version.major !== MINIMUM_LOGS_AGENT_VERSION.major) {
    return version.major > MINIMUM_LOGS_AGENT_VERSION.major
      ? DeviceLogsAgentCapability.SUPPORTED
      : DeviceLogsAgentCapability.UNSUPPORTED;
  }
  return version.minor < MINIMUM_LOGS_AGENT_VERSION.minor
    ? DeviceLogsAgentCapability.UNSUPPORTED
    : DeviceLogsAgentCapability.SUPPORTED;
};

export type DeviceLogsContext = {
  deviceId: string;
  /** Organization the device was read in; two organizations may hold a device of the same name. */
  organizationId: string;
  agentVersion: string | undefined;
  grants: DeviceLogsGrants;
};

const CONTEXT_KEY_SEPARATOR = '\u0000';

/**
 * Names the context a retrieval belongs to. Log text, the transport decision and any request in
 * flight are only ever valid for the context they were produced in, so the key spells out every
 * input that decision depended on rather than standing in for it with the device name.
 */
export const getDeviceLogsContextKey = ({
  deviceId,
  organizationId,
  agentVersion,
  grants,
}: DeviceLogsContext): string =>
  [
    deviceId,
    organizationId,
    agentVersion ?? '',
    String(grants.canGetDeviceLogs),
    String(grants.canGetDeviceConsole),
  ].join(CONTEXT_KEY_SEPARATOR);

/**
 * Reports a grant that was held and is not held any more.
 *
 * A withdrawal ends the retrieval it permitted and clears what that produced. Newly holding a
 * grant is not the same event: it cannot make output already shown unauthorized, and treating it
 * as one would discard the retry it just made possible.
 */
export const isDeviceLogsGrantWithdrawn = (previous: DeviceLogsGrants, current: DeviceLogsGrants): boolean =>
  (previous.canGetDeviceLogs && !current.canGetDeviceLogs) ||
  (previous.canGetDeviceConsole && !current.canGetDeviceConsole);

export type DeviceLogsTransportInput = {
  grants: DeviceLogsGrants;
  agentVersion: string | undefined;
  /**
   * True once the service has refused this device's logs because its agent cannot answer them.
   * The caller scopes that memory to the device, organization, agent version and grants, so a
   * change to any of them starts the decision over.
   */
  isAgentCapabilityRefused?: boolean;
};

/**
 * Reports that the device does not support log retrieval API, and the caller has no "devices/console" permission.
 * The Logs tab shows an explanation instead of offering a search that cannot succeed.
 */
export const isDeviceLogsUnavailable = ({ grants, agentVersion }: DeviceLogsTransportInput): boolean =>
  grants.canGetDeviceLogs &&
  !grants.canGetDeviceConsole &&
  getDeviceLogsAgentCapability(agentVersion) === DeviceLogsAgentCapability.UNSUPPORTED;

/**
 * Chooses the transport for the next retrieval.
 *
 * The logs grant and the console grant are independent, and neither implies the other. A caller
 * holding only the console grant keeps the console transport. A caller holding the logs grant
 * uses the API, except where the console is also granted and the device has already said it
 * cannot answer: either by reporting a version from a line that predates log retrieval, or by
 * having been refused for that reason. A caller holding only the logs grant never opens a
 * console session; it is shown whatever the service answers.
 */
export const selectDeviceLogsTransport = ({
  grants,
  agentVersion,
  isAgentCapabilityRefused = false,
}: DeviceLogsTransportInput): DeviceLogsTransport => {
  if (!grants.canGetDeviceLogs) {
    return grants.canGetDeviceConsole ? DeviceLogsTransport.CONSOLE : DeviceLogsTransport.NONE;
  }
  if (!grants.canGetDeviceConsole) {
    return DeviceLogsTransport.REST;
  }
  const isKnownOldAgent = getDeviceLogsAgentCapability(agentVersion) === DeviceLogsAgentCapability.UNSUPPORTED;
  return isKnownOldAgent || isAgentCapabilityRefused ? DeviceLogsTransport.CONSOLE : DeviceLogsTransport.REST;
};

export type DeviceLogsFallbackInput = {
  /** The refusal the service sent, or undefined when the attempt failed some other way. */
  failure: DeviceLogFailure | undefined;
  /** True once any log text has been shown for this attempt. */
  hasContent: boolean;
  /** True while this attempt is still the one the user is waiting for. */
  isCurrentRequest: boolean;
  /** The console grant as re-read from the API, not as remembered from an earlier render. */
  hasFreshConsoleGrant: boolean;
};

/**
 * Reports whether an attempt on the API may be retried once on the console transport.
 *
 * The only refusal that earns a retry is the service's structured statement, before any content,
 * that the device's agent does not implement log retrieval. Every other outcome -- any other 501,
 * a failure reported inside the stream, a denial, an absent device, a transport or validation
 * failure, or an attempt the user has already left behind -- is reported as it stands. The
 * service remains the authority on what this caller may read, so a console grant that is not
 * currently held is not a fallback.
 */
export const canFallBackToConsole = ({
  failure,
  hasContent,
  isCurrentRequest,
  hasFreshConsoleGrant,
}: DeviceLogsFallbackInput): boolean =>
  failure !== undefined && isCapabilityUnsupported(failure) && !hasContent && isCurrentRequest && hasFreshConsoleGrant;
