# assets-only

Storage only: the pictures of https://tonyxtyan.github.io/PhysicsKits/, kept off `main` so that `main` stays small. This branch has
its own root and shares no history with `main`, so it can't be merged into it by accident.

`main` names one commit of this branch in its `assets-only.lock`, and the build of the page takes the pictures from exactly that
commit. A new picture is a new commit here, and then its number in the lock. Nothing here runs, and a push here publishes nothing.
