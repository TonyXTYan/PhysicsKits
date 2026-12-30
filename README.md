# assets-only

Storage only: the pictures and clips of https://tonyxtyan.github.io/PhysicsKits/, kept off `main` so that `main` stays small. This branch has
its own root and shares no history with `main`, so it can't be merged into it by accident.

`main` names one commit of this branch in its `assets-only.lock`, and the build of the page takes them from exactly that
commit. A new picture is a new commit here, and then its number in the lock. Nothing here runs, and a push here publishes nothing.

Every lab has a picture, and most have a clip of the same name, 640 by 400 at 30 frames a second, with no sound. The clips of SRKit, EMKit
and ThermoKit are the labs themselves, drawn frame by frame, and their pictures are frames of them. Labs of EMKit and ThermoKit without a
clip have the picture of the kit's own front page. Those of QMKit and GRKit are smaller versions of the clips there.
