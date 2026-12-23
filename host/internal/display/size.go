package display

import "math"

const (
	shortestSide = 800
	longestSide  = 2560
)

var DefaultSize = Size{Width: 1440, Height: 900}

type Size struct{ Width, Height int }

func Fit(viewport Size) Size {
	width, height := float64(max(viewport.Width, 1)), float64(max(viewport.Height, 1))
	scale := min(max(1, shortestSide/min(width, height)), longestSide/max(width, height))
	return Size{Width: fitSide(width * scale), Height: fitSide(height * scale)}
}

func fitSide(length float64) int {
	return int(min(max(2*math.Round(length/2), shortestSide), longestSide))
}
