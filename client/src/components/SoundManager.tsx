import { useEffect } from "react";
import { useAudio } from "../lib/stores/useAudio";

export default function SoundManager() {
  const setBackgroundMusic = useAudio(state => state.setBackgroundMusic);
  const setHitSound = useAudio(state => state.setHitSound);
  const setSuccessSound = useAudio(state => state.setSuccessSound);

  useEffect(() => {
    const bg = new Audio("/sounds/background.mp3");
    bg.loop = true;
    bg.volume = 0.2;
    setBackgroundMusic(bg);

    const hit = new Audio("/sounds/hit.mp3");
    hit.volume = 0.3;
    setHitSound(hit);

    const success = new Audio("/sounds/success.mp3");
    success.volume = 0.5;
    setSuccessSound(success);
  }, [setBackgroundMusic, setHitSound, setSuccessSound]);

  return null;
}
