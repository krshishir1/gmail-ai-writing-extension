import React, { useState } from 'react';
import './index.css';
import DraftAssistant from './components/DraftAssistant';
import { AIBubbleMenu } from './components/AIBubbleMenu';

const App = () => {
  const [showBubble, setShowBubble] = useState(true);

  // Mock selection for design testing
  const mockSelection = {
    text: "Could you please provide an update on where things stand? I'd appreciate any insights on progress made since our last discussion.",
    rect: {
      top: 200,
      bottom: 240,
      left: 100,
      right: 500,
      width: 400,
      height: 40,
      x: 100,
      y: 200,
      toJSON: () => {}
    } as DOMRect
  };

  return (
    <div id="activate-fellow-root" className="min-h-screen bg-slate-100 p-8 font-sans">
      <div className="max-w-4xl mx-auto space-y-12">
        <header className="space-y-2">
          <h1 className="text-3xl font-bold text-slate-800">Extension UI Sandbox</h1>
          <p className="text-slate-500">Preview and iterate on extension components locally.</p>
        </header>

        {/* Draft Assistant Preview */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">Draft Assistant</h2>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm relative h-[400px] flex items-end">
            <DraftAssistant />
          </div>
        </section>

        {/* Bubble Menu Preview */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">AI Bubble Menu (Selected Text)</h2>
          <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm min-h-[300px] relative">
            <p className="text-slate-800 leading-relaxed max-w-2xl">
              This is a demonstration of the AI Bubble Menu. 
              <span className="bg-teal-100/50 border-b-2 border-teal-400 text-slate-900 px-1">
                {mockSelection.text}
              </span> 
              The menu should appear floating exactly below the highlighted text.
            </p>
            
            {showBubble && (
              <AIBubbleMenu 
                selection={mockSelection}
                onAction={async (action, prompt) => {
                  console.log(`Action: ${action}, Prompt: ${prompt}`);
                  await new Promise(r => setTimeout(r, 1500));
                }}
                onClose={() => setShowBubble(false)}
              />
            )}

            {!showBubble && (
              <button 
                onClick={() => setShowBubble(true)}
                className="mt-8 px-4 py-2 bg-slate-800 text-white rounded-lg text-sm font-medium"
              >
                Reset Bubble Preview
              </button>
            )}
          </div>
        </section>

        <p className="mt-8 text-slate-400 text-sm font-medium text-center">
          Running in <span className="text-teal-600">Vite Dev Mode</span>
        </p>
      </div>
    </div>
  );
};

export default App;
