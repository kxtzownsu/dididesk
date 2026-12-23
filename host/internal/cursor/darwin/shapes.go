//go:build darwin

package darwin

import "github.com/coinbaselarper/opendesk/host/internal/cursor"

const rememberedShapes = 32

type shapeReader struct {
	read       func(*look) error
	shown      *look
	spare      *look
	shape      *cursor.Shape
	remembered map[fingerprint]*cursor.Shape
	order      []fingerprint
}

func newShapeReader(read func(*look) error) *shapeReader {
	return &shapeReader{
		read:       read,
		shown:      newLook(),
		spare:      newLook(),
		remembered: map[fingerprint]*cursor.Shape{},
	}
}

func (r *shapeReader) current() (*cursor.Shape, error) {
	if err := r.read(r.spare); err != nil {
		return nil, err
	}
	if r.shape != nil && r.spare.equal(r.shown) {
		return r.shape, nil
	}
	shape, err := r.recall(r.spare)
	if err != nil {
		return nil, err
	}
	r.shown, r.spare, r.shape = r.spare, r.shown, shape
	return shape, nil
}

func (r *shapeReader) recall(l *look) (*cursor.Shape, error) {
	key := l.fingerprint()
	if shape, known := r.remembered[key]; known {
		return shape, nil
	}
	shape, err := encode(l)
	if err != nil {
		return nil, err
	}
	if len(r.order) == rememberedShapes {
		delete(r.remembered, r.order[0])
		r.order = r.order[1:]
	}
	r.remembered[key] = shape
	r.order = append(r.order, key)
	return shape, nil
}
