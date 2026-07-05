# fonts/

Drop your nine font files here, named exactly:

```
font-1.ttf
font-2.ttf
font-3.ttf
font-4.ttf
font-5.ttf
font-6.ttf
font-7.ttf
font-8.ttf
font-9.ttf
```

`style.css` already declares `@font-face` rules pointing at these paths
(`rot-1` through `rot-9`), so as soon as the files land here and you push,
every character in the editor will cycle through all nine on a loop.

Other formats work too if you adjust the `@font-face` `src` line for that
font — e.g. for `.otf` change `format("truetype")` to `format("opentype")`,
or for `.woff2` use `format("woff2")`. Mixed formats across the nine slots
are fine, the file extension per slot just needs to match what's referenced
in `style.css`.

This README is just a placeholder so the folder exists in git — delete it
once your font files are in here (empty folders don't get tracked by git).
