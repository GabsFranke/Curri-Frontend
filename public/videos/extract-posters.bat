@echo off
REM Extract poster images from all videos recursively
REM Requires ffmpeg to be installed and in PATH

echo Extracting posters from all .mp4 files recursively...

for /r %%f in (*.mp4) do (
    echo Processing: %%f
    ffmpeg -i "%%f" -ss 00:00:01 -vframes 1 -q:v 2 "%%~dpnf.jpg" -y
)

echo Done! Posters saved next to each video
pause
