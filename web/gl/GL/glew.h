/* Pengganti GLEW untuk browser: header OpenGL dari gl4es.
   Zandronum menyimpan sendiri penunjuk fungsinya (gl/api/gl_api.h); nama itu
   diganti (zan_rename.h, dibuat saat build) agar tidak bentrok dengan gl4es. */
#ifndef ZAN_GLEW_H
#define ZAN_GLEW_H
#include <GL/gl.h>
#include <GL/glext.h>
#include <GL/glu.h>
#include "zan_rename.h"
#endif
