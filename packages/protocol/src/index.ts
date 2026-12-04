/**
 * @hermes-app/protocol — vendored Hermes gateway JSON-RPC client.
 *
 * Subset of `@hermes/shared` (Hermes Agent, MIT licensed) that the standalone
 * desktop + mobile app needs to talk to a Hermes gateway over WebSocket.
 * Zero runtime dependencies; runs in Node, Electron, and React Native.
 */

export * from './gateway-events.ts'
export {
  DEFAULT_HEARTBEAT_DEADLINE_MS,
  DEFAULT_HEARTBEAT_INTERVAL_MS,
  type GatewayRequestId,
  JSON_RPC_INTERNAL_ERROR,
  JSON_RPC_METHOD_NOT_FOUND,
  jsonRpcErrorFromFrame,
  type JsonRpcErrorPayload,
  jsonRpcErrorReason,
  type JsonRpcFrame,
  JsonRpcGatewayError,
  JsonRpcRequestChannel,
  type JsonRpcRequestChannelOptions,
  type JsonRpcTransport,
  type ServerRequest,
  type ServerRequestHandler,
  type ServerRequestParams,
  wireFrameText,
} from './json-rpc-channel.ts'
export {
  APPROVAL_RESPOND_TIMEOUT_MS,
  type ConnectionState,
  type GatewayClientOptions,
  GatewayEventHub,
  isGatewayWebSocketUrl,
  JsonRpcGatewayClient,
  type WebSocketLike,
} from './json-rpc-gateway.ts'
