/* Fungsi yang tidak disediakan Emscripten. SEMENTARA: hanya supaya engine bisa
   di-link. Semuanya melapor gagal/kosong dan perlu diganti sebelum bisa dimainkan. */
#include <errno.h>
#include <semaphore.h>
#include <wordexp.h>
#include <SDL.h>
#include <SDL_events.h>
#include <SDL_keyboard.h>
#include <SDL_mouse.h>

Uint8 SDL_GetRelativeMouseState(int *x, int *y) { if (x) *x = 0; if (y) *y = 0; return 0; }
void SDL_GetKeyRepeat(int *delay, int *interval) { if (delay) *delay = 0; if (interval) *interval = 0; }
int wordexp(const char *words, wordexp_t *result, int flags) { (void)words; (void)result; (void)flags; return WRDE_NOSPACE; }
void wordfree(wordexp_t *result) { (void)result; }
int sem_getvalue(sem_t *sem, int *value) { (void)sem; (void)value; errno = ENOSYS; return -1; }
