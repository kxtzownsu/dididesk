package session

import (
	"strings"
	"time"
)

const (
	grantWindow         = time.Minute
	maxStartsPerGrant   = 30
	grantTokenSeparator = "."
)

type grantStarts struct {
	since time.Time
	count int
}

type grantLimiter map[string]*grantStarts

func (l grantLimiter) allow(grant string, now time.Time) bool {
	for key, starts := range l {
		if now.Sub(starts.since) >= grantWindow {
			delete(l, key)
		}
	}
	signed := grant[:strings.LastIndex(grant, grantTokenSeparator)+1]
	starts, known := l[signed]
	if !known {
		starts = &grantStarts{since: now}
		l[signed] = starts
	}
	starts.count++
	return starts.count <= maxStartsPerGrant
}
