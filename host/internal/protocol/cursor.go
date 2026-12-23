package protocol

import (
	"encoding/base64"
	"encoding/binary"
	"math"
	"regexp"

	"github.com/coinbaselarper/opendesk/host/internal/protocol/fields"
)

const (
	MaxCursorShapes    = 32
	maxCursorDimension = 512
	maxCursorImage     = 49_152
	minCursorImage     = 64
	maxCursorPixels    = 1024
	maxDisplayWidth    = 65_535

	pngHeaderText   = 32
	pngChunkOffset  = 12
	pngWidthOffset  = 16
	pngHeightOffset = 20
)

var pngPattern = regexp.MustCompile(`^iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$`)

type CursorMode string

const (
	CursorModeShape  CursorMode = "shape"
	CursorModeHidden CursorMode = "hidden"
	CursorModeVideo  CursorMode = "video"
)

type CursorShape struct {
	ID       int     `json:"id"`
	Width    float64 `json:"width"`
	Height   float64 `json:"height"`
	HotspotX float64 `json:"hotspotX"`
	HotspotY float64 `json:"hotspotY"`
	Image    string  `json:"image"`
}

type Cursor struct {
	Mode CursorMode `json:"mode"`
	ID   *int       `json:"id,omitempty"`

	DisplayWidth float64 `json:"displayWidth,omitempty"`
}

func (CursorShape) Type() string { return "cursor-shape" }
func (Cursor) Type() string      { return "cursor" }

func (c CursorShape) Usable() bool {
	return isCursorLength(c.Width) && isCursorLength(c.Height) &&
		isCursorOffset(c.HotspotX) && isCursorOffset(c.HotspotY) &&
		len(c.Image) >= minCursorImage && len(c.Image) <= maxCursorImage &&
		pngPattern.MatchString(c.Image) && hasSafePNGSize(c.Image)
}

func hasSafePNGSize(image string) bool {
	header, err := base64.StdEncoding.DecodeString(image[:pngHeaderText])
	if err != nil || string(header[pngChunkOffset:pngWidthOffset]) != "IHDR" {
		return false
	}
	return isCursorSide(binary.BigEndian.Uint32(header[pngWidthOffset:])) &&
		isCursorSide(binary.BigEndian.Uint32(header[pngHeightOffset:]))
}

func isCursorSide(pixels uint32) bool { return pixels >= 1 && pixels <= maxCursorPixels }

func IsDisplayWidth(points float64) bool { return points >= 1 && points <= maxDisplayWidth }

func EncodeCursorImage(png []byte) string { return base64.StdEncoding.EncodeToString(png) }

func parseCursorShape(r *fields.Reader) Message {
	shape := CursorShape{
		ID:    readCursorID(r),
		Width: r.Number("width"), Height: r.Number("height"),
		HotspotX: r.Number("hotspotX"), HotspotY: r.Number("hotspotY"),
		Image: r.String("image"),
	}
	if !shape.Usable() {
		r.Fail("image", "or its measurements are out of range")
	}
	return shape
}

func parseCursor(r *fields.Reader) Message {
	cursor := Cursor{Mode: fields.OneOf(r, "mode", CursorModeShape, CursorModeHidden, CursorModeVideo)}
	if cursor.Mode == CursorModeShape {
		cursor.ID = new(readCursorID(r))
		cursor.DisplayWidth = r.Number("displayWidth")
		if !IsDisplayWidth(cursor.DisplayWidth) {
			r.Fail("displayWidth", "is out of range")
		}
	}
	return cursor
}

func readCursorID(r *fields.Reader) int { return int(r.Integer("id", 0, math.MaxInt32)) }

func isCursorLength(value float64) bool { return value > 0 && value <= maxCursorDimension }

func isCursorOffset(value float64) bool { return value >= 0 && value <= maxCursorDimension }
