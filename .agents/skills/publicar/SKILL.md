---
name: publicar
description: Valida los cambios, hace el commit y los sube a Local y, si se pide, a main (producción), y confirma que GitHub y Vercel terminaron bien. Úsala solo cuando el usuario pida hacer commit, subir o publicar; nunca por iniciativa propia.
---

<!-- Skill del proyecto. La misma copia vive en .claude/skills/ (Claude Code) y .agents/skills/ (Codex): si cambias una, cambia la otra. -->

# Publicar

`main` es producción: Vercel la despliega con cada push. Sube solo a las ramas que el usuario nombró: «a local» es `Local`; «a local y a main», las dos. Si no dijo cuáles, solo `Local`.

## 1. Mirar qué se sube

`git fetch`, `git status --short` y `git diff --stat`. Detente y pregunta si:

- hay cambios que no son de lo pedido o parecen de otra tarea;
- aparece algo que no debe ir al repo (`.env*`, claves, capturas, videos, archivos temporales);
- `origin/main` tiene commits que `Local` no tiene (`git rev-list --left-right --count HEAD...origin/main`).

Si hay una migración nueva, comprueba que el código funcione antes de aplicarla. Si no, no publiques en `main` hasta que el usuario confirme que la aplicó.

## 2. Validar

En paralelo, y sin repetir lo que ya pasó sobre estos mismos archivos: `npm run format:check`, `npm run lint` y `npm run build`. Agrega `npm test` si cambió `src/domain/`, `supabase/` o las dependencias. Si algo falla, corrígelo si es del cambio; si no, avisa y no subas.

## 3. Commit y push

- Un commit por tema, en inglés y con el formato del historial: `[FRONT] …`, `[DB] …`, `[FRONT][DB] …`, `[DOCS] …`, `[CHORE] …`. Una frase que diga qué cambia para quien usa la app.
- **Título de 70 caracteres como máximo**, contando la etiqueta: GitHub corta los más largos. El detalle va en una descripción, tras una línea en blanco (segundo `-m`).
- **Sin coautor:** ninguna línea `Co-Authored-By` ni firma de la herramienta.
- `git push origin Local`; para producción, además `git push origin Local:main` y `git branch -f main Local`.
- Nunca `--force`, `--no-verify` ni reescribir commits ya subidos.

## 4. Confirmar

```bash
node scripts/verificar-publicacion.mjs
```

Espera las revisiones de GitHub y Vercel y resume el resultado (código 0 correcto, 1 falló, 2 sin terminar: vuelve a correrlo). Si fue a `main`, comprueba también que `https://edh-tournaments.vercel.app` responda. No digas que quedó publicado antes de esto.

## Informe

En pocas líneas: commit, ramas, resultado de las revisiones y **lo que le toca hacer al usuario** (migraciones por aplicar en el SQL Editor, en orden; Edge Functions por desplegar).
