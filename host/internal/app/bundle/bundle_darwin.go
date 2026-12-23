package bundle

/*
#include <errno.h>
#include <libproc.h>
#include <stdint.h>
#include <string.h>
#include <sys/types.h>
#include <unistd.h>

int csops(pid_t pid, unsigned int operation, void *data, size_t size);

enum { signingIdentity = 11, identityHeader = 8 };

static int executablePath(char *path, uint32_t size) {
  return proc_pidpath(getpid(), path, size) > 0 ? 0 : errno;
}

static int signedIdentity(char *identity, size_t size) {
  char blob[1024] = {0};
  if (csops(getpid(), signingIdentity, blob, sizeof(blob) - 1) != 0) {
    return errno;
  }
  strlcpy(identity, blob + identityHeader, size);
  return 0;
}
*/
import "C"

import (
	"errors"
	"fmt"
	"path/filepath"
	"syscall"
)

const maxIdentityLength = 1024

func Contains() (bool, error) {
	var path [C.PROC_PIDPATHINFO_MAXSIZE]C.char
	if code := C.executablePath(&path[0], C.uint32_t(len(path))); code != 0 {
		return false, fmt.Errorf("find this program: %w", syscall.Errno(code))
	}
	executable, err := filepath.EvalSymlinks(C.GoString(&path[0]))
	if err != nil {
		return false, fmt.Errorf("find this program: %w", err)
	}
	signedAs, err := signingIdentity()
	if err != nil {
		return false, err
	}
	return isApp(executable, signedAs), nil
}

func signingIdentity() (string, error) {
	var identity [maxIdentityLength]C.char
	code := syscall.Errno(C.signedIdentity(&identity[0], C.size_t(len(identity))))
	if errors.Is(code, syscall.ENOENT) || errors.Is(code, syscall.EINVAL) {
		return "", nil
	}
	if code != 0 {
		return "", fmt.Errorf("read this program's signature: %w", code)
	}
	return C.GoString(&identity[0]), nil
}
