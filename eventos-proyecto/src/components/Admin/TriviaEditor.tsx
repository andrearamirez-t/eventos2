import React from 'react';
import { Plus, Trash2, HelpCircle, CheckCircle2 } from 'lucide-react';
import { TriviaConfig, TriviaQuestion } from '../../types';

interface TriviaEditorProps {
  config: TriviaConfig | null;
  onChange: (config: TriviaConfig) => void;
}

export const TriviaEditor: React.FC<TriviaEditorProps> = ({ config, onChange }) => {
  const currentConfig = config || { questions: [] };

  const addQuestion = () => {
    const newQuestion: TriviaQuestion = {
      question: '',
      options: ['', '', '', ''],
      correctAnswer: 0
    };
    onChange({ ...currentConfig, questions: [...currentConfig.questions, newQuestion] });
  };

  const updateQuestion = (index: number, updates: Partial<TriviaQuestion>) => {
    const newQuestions = [...currentConfig.questions];
    newQuestions[index] = { ...newQuestions[index], ...updates };
    onChange({ ...currentConfig, questions: newQuestions });
  };

  const removeQuestion = (index: number) => {
    const newQuestions = currentConfig.questions.filter((_, i) => i !== index);
    onChange({ ...currentConfig, questions: newQuestions });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h5 className="font-black text-[10px] uppercase tracking-widest text-indigo-500">Trivia del Stand</h5>
        <button
          onClick={addQuestion}
          className="p-2 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-100 transition-all flex items-center gap-1 text-[10px] font-black uppercase"
        >
          <Plus className="w-3 h-3" /> Añadir Pregunta
        </button>
      </div>

      <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
        {currentConfig.questions.length === 0 ? (
          <div className="text-center py-8 bg-slate-50 dark:bg-slate-950 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800">
            <HelpCircle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-400">No hay preguntas aún</p>
          </div>
        ) : (
          currentConfig.questions.map((q, qIndex) => (
            <div key={qIndex} className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800 relative group">
              <button
                onClick={() => removeQuestion(qIndex)}
                className="absolute top-2 right-2 p-1 text-slate-300 hover:text-red-500 transition-all"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              <div className="mb-4">
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Pregunta {qIndex + 1}</label>
                <input
                  type="text"
                  value={q.question}
                  onChange={(e) => updateQuestion(qIndex, { question: e.target.value })}
                  className="w-full bg-transparent border-b-2 border-slate-200 dark:border-slate-800 focus:border-indigo-500 outline-none py-2 font-bold transition-all"
                  placeholder="Escribe la pregunta..."
                />
              </div>

              <div className="grid grid-cols-1 gap-2">
                {q.options.map((opt, oIndex) => (
                  <div key={oIndex} className="flex items-center gap-2">
                    <button
                      onClick={() => updateQuestion(qIndex, { correctAnswer: oIndex })}
                      className={`p-1 rounded-full transition-all ${q.correctAnswer === oIndex ? 'text-green-500' : 'text-slate-200'}`}
                    >
                      <CheckCircle2 className="w-5 h-5" />
                    </button>
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const newOptions = [...q.options];
                        newOptions[oIndex] = e.target.value;
                        updateQuestion(qIndex, { options: newOptions });
                      }}
                      className={`flex-1 px-3 py-2 rounded-xl text-xs font-medium border transition-all ${q.correctAnswer === oIndex ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800'}`}
                      placeholder={`Opción ${oIndex + 1}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
