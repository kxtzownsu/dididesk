package protocol

type RejectCode string

const (
	RejectUnauthorized       RejectCode = "unauthorized"
	RejectBusy               RejectCode = "busy"
	RejectCaptureUnavailable RejectCode = "capture-unavailable"
	RejectUnsupportedCodec   RejectCode = "unsupported-codec"
	RejectInternal           RejectCode = "internal"
)

var rejectCodes = []RejectCode{
	RejectUnauthorized, RejectBusy, RejectCaptureUnavailable, RejectUnsupportedCodec, RejectInternal,
}

type EndCode string

const (
	EndViewerLeft       EndCode = "viewer-left"
	EndHostStopped      EndCode = "host-stopped"
	EndReplaced         EndCode = "replaced"
	EndHostDisconnected EndCode = "host-disconnected"
	EndAccessRemoved    EndCode = "access-removed"
	EndRouteFailed      EndCode = "route-failed"
	EndTampered         EndCode = "tampered"
	EndInternal         EndCode = "internal"
)

var endCodes = []EndCode{
	EndViewerLeft, EndHostStopped, EndReplaced, EndHostDisconnected, EndAccessRemoved,
	EndRouteFailed, EndTampered, EndInternal,
}

type ServerErrorCode string

const (
	ServerBadMessage       ServerErrorCode = "bad-message"
	ServerHostOffline      ServerErrorCode = "host-offline"
	ServerRouteUnavailable ServerErrorCode = "route-unavailable"
	ServerRelayLimit       ServerErrorCode = "relay-limit"
	ServerRateLimited      ServerErrorCode = "rate-limited"
	ServerInternal         ServerErrorCode = "internal"
)

var serverErrorCodes = []ServerErrorCode{
	ServerBadMessage, ServerHostOffline, ServerRouteUnavailable, ServerRelayLimit, ServerRateLimited, ServerInternal,
}

type NoticeCode string

const (
	NoticeScreenPermission NoticeCode = "screen-permission-missing"
	NoticeInputPermission  NoticeCode = "input-permission-missing"
	NoticeDisplayChanged   NoticeCode = "display-changed"
)

var noticeCodes = []NoticeCode{NoticeScreenPermission, NoticeInputPermission, NoticeDisplayChanged}

type Role string

const (
	RoleHost   Role = "host"
	RoleViewer Role = "viewer"
)

type Route string

const (
	RouteCloudflare Route = "cloudflare"
	RouteCoturn     Route = "coturn"
	RouteDirect     Route = "direct"
)

var routes = []Route{RouteCloudflare, RouteCoturn, RouteDirect}

func (r Route) IsRelay() bool { return r != RouteDirect }

type CursorPlacement string

const (
	CursorInVideo CursorPlacement = "video"
	CursorLocal   CursorPlacement = "local"
)

type Codec string

const (
	CodecH264High     Codec = "h264-high"
	CodecH264Baseline Codec = "h264-baseline"
)
