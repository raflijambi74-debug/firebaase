import React, { useState, useEffect } from 'react';
import { ref, onValue, update, remove } from 'firebase/database';
import { db, auth, logActivity, clearLogs } from '../lib/firebase';
import { signOut } from 'firebase/auth';
import { useVoiceAssistant } from '../hooks/useVoiceAssistant';
import { 
  Thermometer, 
  Droplets, 
  Power, 
  Mic, 
  MicOff, 
  LogOut, 
  Settings, 
  Activity,
  Trash2
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Area,
  AreaChart
} from 'recharts';
import { format } from 'date-fns';

interface IoTData {
  Suhu: number;
  Kelembapan: number;
  Relay1: boolean;
  Relay2: boolean;
  Relay3: boolean;
  Relay4: boolean;
  Variation: number;
  Delay: number;
}

interface LogEntry {
  id: string;
  timestamp: number;
  message: string;
}

export default function Dashboard() {
  const [data, setData] = useState<IoTData>({
    Suhu: 0,
    Kelembapan: 0,
    Relay1: false,
    Relay2: false,
    Relay3: false,
    Relay4: false,
    Variation: 0,
    Delay: 1000
  });

  const [historyData, setHistoryData] = useState<{time: string, suhu: number, kelembaban: number}[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [localDelay, setLocalDelay] = useState(1000);

  useEffect(() => {
    if (data.Delay) setLocalDelay(data.Delay);
  }, [data.Delay]);

  // Sound feedback
  const playFeedback = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'id-ID';
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleToggleRelay = async (id: 1|2|3|4, state: boolean) => {
    const updates: any = {};
    updates[`IoT/Relay${id}`] = state;
    if (data.Variation !== 0) {
      updates[`IoT/Variation`] = 0; // manual override stops variation
    }
    await update(ref(db), updates);
    
    const msg = `Relay ${id} ${state ? 'dihidupkan' : 'dimatikan'}`;
    playFeedback(msg);
    logActivity(msg);
  };

  const handleSetVariation = async (v: number) => {
    await update(ref(db), { 'IoT/Variation': v });
    const msg = v === 0 ? 'Mode manual diaktifkan' : `Variasi ${v} diaktifkan`;
    playFeedback(msg);
    logActivity(msg);
  };

  const handleTurnAll = async (state: boolean) => {
    await update(ref(db), {
      'IoT/Relay1': state,
      'IoT/Relay2': state,
      'IoT/Relay3': state,
      'IoT/Relay4': state,
      'IoT/Variation': 0
    });
    const msg = `Semua relay ${state ? 'dihidupkan' : 'dimatikan'}`;
    playFeedback(msg);
    logActivity(msg);
  };

  const { isListening, lastCommand, toggleListening } = useVoiceAssistant(
    data.Suhu,
    data.Kelembapan,
    handleToggleRelay,
    handleSetVariation,
    handleTurnAll
  );

  useEffect(() => {
    const iotRef = ref(db, 'IoT');
    const unsubscribe = onValue(iotRef, (snapshot) => {
      const val = snapshot.val();
      if (val) {
        setData(prev => {
          // If Temp or Humidity changes, append to history
          if (val.Suhu !== prev.Suhu || val.Kelembapan !== prev.Kelembapan) {
            setHistoryData(h => {
              const newEntry = {
                time: format(new Date(), 'HH:mm:ss'),
                suhu: val.Suhu,
                kelembaban: val.Kelembapan
              };
              const newHistory = [...h, newEntry];
              // Keep last 15 entries for smooth chart
              return newHistory.length > 15 ? newHistory.slice(newHistory.length - 15) : newHistory;
            });
          }
          return { ...prev, ...val };
        });
      }
    });

    const logsRef = ref(db, 'IoT/Logs');
    const unsubscribeLogs = onValue(logsRef, (snapshot) => {
      const val = snapshot.val();
      if (val) {
        const parsedLogs = Object.keys(val).map(key => ({
          id: key,
          ...val[key]
        })).sort((a, b) => b.timestamp - a.timestamp);
        setLogs(parsedLogs);
      } else {
        setLogs([]);
      }
    });

    return () => {
      unsubscribe();
      unsubscribeLogs();
    };
  }, []);

  const handleLogout = () => {
    signOut(auth);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      <header className="bg-blue-600 text-white shadow-md sticky top-0 z-10 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Activity className="h-6 w-6" />
            <h1 className="text-xl font-bold">Smart Home IoT</h1>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm hidden sm:inline-block opacity-90">
              {auth.currentUser?.email}
            </span>
            <button 
              onClick={handleLogout}
              className="p-2 bg-blue-700/50 hover:bg-blue-800 rounded-full transition-colors flex items-center justify-center"
              title="Logout"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Sensors & Controls */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Sensor Readings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 flex items-center gap-6">
              <div className="w-14 h-14 rounded-full bg-red-100 text-red-500 flex items-center justify-center shrink-0">
                <Thermometer size={32} />
              </div>
              <div>
                <p className="text-slate-500 font-medium text-sm">Temperature</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold text-slate-800">{data.Suhu?.toFixed(1) || '0'}</span>
                  <span className="text-xl text-slate-500">°C</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 flex items-center gap-6">
              <div className="w-14 h-14 rounded-full bg-blue-100 text-blue-500 flex items-center justify-center shrink-0">
                <Droplets size={32} />
              </div>
              <div>
                <p className="text-slate-500 font-medium text-sm">Humidity</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold text-slate-800">{data.Kelembapan?.toFixed(1) || '0'}</span>
                  <span className="text-xl text-slate-500">%</span>
                </div>
              </div>
            </div>
          </div>

          {/* Voice Command Section */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-800">Voice Assistant</h2>
              <button 
                onClick={toggleListening}
                className={`flex items-center gap-2 px-4 py-2 rounded-full font-medium transition-colors ${
                  isListening 
                    ? 'bg-red-100 text-red-600 animate-pulse' 
                    : 'bg-blue-100 text-blue-600 hover:bg-blue-200'
                }`}
              >
                {isListening ? <Mic size={18} /> : <MicOff size={18} />}
                {isListening ? 'Listening...' : 'Tap to Speak'}
              </button>
            </div>
            {lastCommand && (
              <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 text-sm text-slate-600 italic">
                <span className="font-semibold not-italic text-slate-800">Anda:</span> "{lastCommand}"
              </div>
            )}
            <p className="text-xs text-slate-400 mt-2">
              Try: "Suhu saat ini", "Hidupkan relay 1", "Nyalakan semua", "Variasi 1"
            </p>
          </div>

          {/* Relay Controls */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-slate-800">Relay Controls</h2>
              <div className="flex gap-2">
                <button 
                  onClick={() => handleTurnAll(true)}
                  className="px-3 py-1.5 bg-green-100 text-green-700 rounded-lg text-sm font-medium hover:bg-green-200 transition-colors"
                >
                  Turn ON All
                </button>
                <button 
                  onClick={() => handleTurnAll(false)}
                  className="px-3 py-1.5 bg-red-100 text-red-700 rounded-lg text-sm font-medium hover:bg-red-200 transition-colors"
                >
                  Turn OFF All
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((id) => {
                // @ts-ignore
                const isOn = data[`Relay${id}`];
                return (
                  <button
                    key={id}
                    onClick={() => handleToggleRelay(id as 1|2|3|4, !isOn)}
                    disabled={data.Variation !== 0} // Disable if variation is running
                    className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all ${
                      isOn 
                        ? 'border-blue-500 bg-blue-50 text-blue-600 shadow-md' 
                        : 'border-slate-200 bg-white text-slate-400 hover:border-slate-300'
                    } ${data.Variation !== 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <Power size={32} className="mb-2" />
                    <span className="font-semibold font-sans">Relay {id}</span>
                    <span className="text-xs mt-1">{isOn ? 'ON' : 'OFF'}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-8 border-t border-slate-100 pt-6">
              <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">Automation / Variations</h3>
              <div className="flex flex-wrap gap-3">
                <button 
                  onClick={() => handleSetVariation(0)}
                  className={`px-4 py-2 border rounded-lg font-medium transition-colors ${
                    data.Variation === 0 ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Manual Control
                </button>
                <button 
                  onClick={() => handleSetVariation(1)}
                  className={`px-4 py-2 border rounded-lg font-medium transition-colors ${
                    data.Variation === 1 ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Variation 1 (Rotate)
                </button>
                <button 
                  onClick={() => handleSetVariation(2)}
                  className={`px-4 py-2 border rounded-lg font-medium transition-colors ${
                    data.Variation === 2 ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Variation 2 (Flip-Flop)
                </button>
              </div>

              <div className="mt-8">
                <label className="block text-sm font-bold text-slate-500 uppercase tracking-wider mb-3">
                  Kecepatan Variasi (Delay)
                </label>
                <div className="flex items-center gap-4">
                  <input 
                    type="range" 
                    min="100" 
                    max="5000" 
                    step="100"
                    value={localDelay}
                    onChange={(e) => setLocalDelay(Number(e.target.value))}
                    onMouseUp={(e) => {
                      const val = Number((e.target as HTMLInputElement).value);
                      update(ref(db), { 'IoT/Delay': val });
                      logActivity(`Delay variasi diubah menjadi ${val}ms`);
                    }}
                    onTouchEnd={(e) => {
                      const val = Number((e.target as HTMLInputElement).value);
                      update(ref(db), { 'IoT/Delay': val });
                      logActivity(`Delay variasi diubah menjadi ${val}ms`);
                    }}
                    className="flex-1 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                  <div className="flex items-center gap-2 min-w-[100px]">
                    <input 
                      type="number"
                      value={localDelay}
                      onChange={(e) => setLocalDelay(Number(e.target.value))}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        update(ref(db), { 'IoT/Delay': val });
                        logActivity(`Delay variasi diubah menjadi ${val}ms`);
                      }}
                      className="w-20 px-2 py-1 border border-slate-300 rounded text-sm text-center"
                    />
                    <span className="text-sm font-medium text-slate-500">ms</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          {/* Charts */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <h2 className="text-lg font-bold text-slate-800 mb-6">Environment Data Chart</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={historyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSuhu" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorKelembaban" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="time" textAnchor="end" height={20} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Area type="monotone" dataKey="suhu" stroke="#ef4444" fillOpacity={1} fill="url(#colorSuhu)" name="Temperature °C" />
                  <Area type="monotone" dataKey="kelembaban" stroke="#3b82f6" fillOpacity={1} fill="url(#colorKelembaban)" name="Humidity %" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>

        {/* Right Column: Activities Log */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 h-full flex flex-col max-h-[800px]">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-800">Activity Log</h2>
              <button 
                onClick={clearLogs}
                className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                title="Clear Logs"
              >
                <Trash2 size={18} />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {logs.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                  No activity recorded yet.
                </div>
              ) : (
                logs.map(log => (
                  <div key={log.id} className="relative pl-4">
                    <div className="absolute left-0 top-1.5 w-2 h-2 rounded-full bg-blue-400"></div>
                    <div className="text-xs font-mono text-slate-400 mb-0.5">
                      {format(new Date(log.timestamp), 'dd MMM yyyy, HH:mm:ss')}
                    </div>
                    <div className="text-sm font-medium text-slate-700">
                      {log.message}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
