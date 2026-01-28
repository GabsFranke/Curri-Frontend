/**
 * Get the poster image path for a video (poster is stored next to the video)
 * @param videoSrc - Path to the video file
 * @returns Path to the poster image, or undefined if no video source
 */
export const getPosterPath = (videoSrc: string | undefined): string | undefined => {
  if (!videoSrc) return undefined;
  return videoSrc.replace('.mp4', '.jpg');
};
