package display

import "testing"

func TestFitKeepsTheShapeWithinLimits(t *testing.T) {
	for viewport, want := range map[Size]Size{
		{1440, 900}:   {1440, 900},
		{1366, 767}:   {1424, 800},
		{390, 844}:    {800, 1732},
		{844, 390}:    {1732, 800},
		{1, 1}:        {800, 800},
		{801, 1001}:   {802, 1002},
		{3440, 1440}:  {2560, 1072},
		{16384, 9216}: {2560, 1440},
		{16384, 1}:    {2560, 800},
		{200, 2000}:   {800, 2560},
		{0, -5}:       {800, 800},
	} {
		if got := Fit(viewport); got != want {
			t.Errorf("%v became %v, want %v", viewport, got, want)
		}
	}
	if got := Fit(DefaultSize); got != DefaultSize {
		t.Errorf("the default size became %v", got)
	}
}
