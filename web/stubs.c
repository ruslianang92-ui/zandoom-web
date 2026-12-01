/* Fungsi yang tidak disediakan Emscripten. Selain gerak mouse, semuanya
   hanya melapor gagal/kosong. */
#include <emscripten.h>
#include <errno.h>
#include <semaphore.h>
#include <wordexp.h>
#include <SDL.h>
#include <SDL_events.h>
#include <SDL_keyboard.h>
#include <SDL_mouse.h>
#include <SDL_video.h>

/* Gerak mouse relatif saat pointer terkunci (dipakai untuk melihat sekeliling). */
EM_JS(void, zan_mouse_delta, (int *x, int *y), {
	let m = Module.zanMouse;
	if (!m) {
		m = Module.zanMouse = { x: 0, y: 0 };
		document.addEventListener('mousemove', e => {
			if (document.pointerLockElement) { m.x += e.movementX; m.y += e.movementY; }
		});
	}
	if (x) HEAP32[x >> 2] = m.x;
	if (y) HEAP32[y >> 2] = m.y;
	m.x = m.y = 0;
});
Uint8 SDL_GetRelativeMouseState(int *x, int *y) { zan_mouse_delta(x, y); return 0; }
void SDL_GetKeyRepeat(int *delay, int *interval) { if (delay) *delay = 0; if (interval) *interval = 0; }
int wordexp(const char *words, wordexp_t *result, int flags) { (void)words; (void)result; (void)flags; return WRDE_NOSPACE; }
void wordfree(wordexp_t *result) { (void)result; }
int sem_getvalue(sem_t *sem, int *value) { (void)sem; (void)value; errno = ENOSYS; return -1; }

/* Gamma layar tidak bisa dibaca di browser. */
int SDL_GetGammaRamp(Uint16 *red, Uint16 *green, Uint16 *blue) { (void)red; (void)green; (void)blue; return -1; }
