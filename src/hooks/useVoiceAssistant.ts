import { useState, useEffect, useCallback } from 'react';
import { ref, update, get } from 'firebase/database';
import { db, logActivity } from '../lib/firebase';

// Web Speech API interfaces
const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

export function useVoiceAssistant(
  suhu: number | null, 
  kelembaban: number | null,
  handleToggleRelay: (id: 1|2|3|4, state: boolean) => void,
  handleSetVariation: (v: number) => void,
  handleTurnAll: (state: boolean) => void
) {
  const [isListening, setIsListening] = useState(false);
  const [lastCommand, setLastCommand] = useState('');

  const speak = useCallback((text: string) => {
    if ('speechSynthesis' in window) {
      // Cancel any ongoing speech
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'id-ID'; // Indonesian
      window.speechSynthesis.speak(utterance);
    }
  }, []);

  const processCommand = useCallback((command: string) => {
    const text = command.toLowerCase();
    setLastCommand(command);

    if (text.includes('suhu') || text.includes('temperatur') || text.includes('kelembapan') || text.includes('kelembaban')) {
      const response = `Suhu saat ini adalah ${suhu !== null ? suhu : 'belum tersedia'} derajat celcius dan kelembaban ${kelembaban !== null ? kelembaban : 'belum tersedia'} persen.`;
      logActivity(`Perintah suara ditanyakan: ${command}. Respon: ${response}`);
      speak(response);
    }
    // Relay Commands
    else if (text.includes('hidupkan relay 1') || text.includes('nyalakan relay 1')) {
      handleToggleRelay(1, true);
    }
    else if (text.includes('matikan relay 1')) {
      handleToggleRelay(1, false);
    }
    else if (text.includes('hidupkan relay 2') || text.includes('nyalakan relay 2')) {
      handleToggleRelay(2, true);
    }
    else if (text.includes('matikan relay 2')) {
      handleToggleRelay(2, false);
    }
    else if (text.includes('hidupkan relay 3') || text.includes('nyalakan relay 3')) {
      handleToggleRelay(3, true);
    }
    else if (text.includes('matikan relay 3')) {
      handleToggleRelay(3, false);
    }
    else if (text.includes('hidupkan relay 4') || text.includes('nyalakan relay 4')) {
      handleToggleRelay(4, true);
    }
    else if (text.includes('matikan relay 4')) {
      handleToggleRelay(4, false);
    }
    // All Relays
    else if (text.includes('hidupkan semua') || text.includes('nyalakan semua')) {
      handleTurnAll(true);
    }
    else if (text.includes('matikan semua')) {
      handleTurnAll(false);
    }
    // Variations
    else if (text.includes('variasi 1') || text.includes('variasi satu')) {
      handleSetVariation(1);
    }
    else if (text.includes('variasi 2') || text.includes('variasi dua')) {
      handleSetVariation(2);
    }
    else if (text.includes('matikan variasi') || text.includes('manual')) {
      handleSetVariation(0);
    }
    else {
      speak("Perintah tidak dikenali.");
    }
  }, [suhu, kelembaban, handleToggleRelay, handleSetVariation, handleTurnAll, speak]);

  const toggleListening = useCallback(() => {
    if (!SpeechRecognition) {
      alert("Browser Anda tidak mendukung Web Speech API.");
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'id-ID';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
      speak("Mendengarkan...");
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      processCommand(transcript);
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error', event.error);
      setIsListening(false);
      if (event.error === 'not-allowed') {
        speak("Akses mikrofon ditolak. Berikan izin mikrofon untuk menggunakan fitur suara.");
      } else {
        speak("Terjadi kesalahan pada fitur suara.");
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  }, [isListening, processCommand, speak]);

  return { isListening, lastCommand, toggleListening, speak };
}
