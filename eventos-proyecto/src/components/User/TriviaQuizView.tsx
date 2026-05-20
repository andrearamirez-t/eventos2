import React, { useState, useEffect } from 'react';
import { CheckCircle2, XCircle, Trophy, ArrowRight, Timer } from 'lucide-react';
import { Station, TriviaConfig } from '../../types';
import { motion, AnimatePresence } from 'motion/react';

interface TriviaQuizViewProps {
  station: Station;
  config: TriviaConfig;
  onComplete: (score: number, total: number, details: any[], timeTaken: number) => void;
  onClose: () => void;
}

export const TriviaQuizView: React.FC<TriviaQuizViewProps> = ({ station, config, onComplete, onClose }) => {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [answers, setAnswers] = useState<any[]>([]);
  const [startTime] = useState(Date.now());
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [startTime]);

  const currentQuestion = config.questions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === config.questions.length - 1;

  const handleOptionClick = (index: number) => {
    if (isAnswered) return;
    setSelectedOption(index);
    setIsAnswered(true);
    
    const correct = index === currentQuestion.correctAnswer;
    if (correct) setScore(prev => prev + 1);
    
    setAnswers(prev => [...prev, {
      question: currentQuestion.question,
      selected: index,
      correctIndex: currentQuestion.correctAnswer,
      isCorrect: correct
    }]);
  };

  const handleNext = () => {
    if (isLastQuestion) {
      const finalTime = (Date.now() - startTime) / 1000;
      onComplete(score, config.questions.length, answers, finalTime);
    } else {
      setCurrentQuestionIndex(prev => prev + 1);
      setSelectedOption(null);
      setIsAnswered(false);
    }
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-[100] bg-white dark:bg-slate-950 flex flex-col">
      {/* Header */}
      <div className="p-6 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl ${station.color} flex items-center justify-center text-white shadow-lg`}>
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <h4 className="font-black text-xs uppercase tracking-widest text-indigo-500">Trivia: {station.name}</h4>
            <div className="flex items-center gap-3">
              <p className="text-sm font-bold">Pregunta {currentQuestionIndex + 1} de {config.questions.length}</p>
              <div className="flex items-center gap-1 text-slate-400 font-mono text-xs bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                <Timer className="w-3 h-3" />
                {formatTime(seconds)}
              </div>
            </div>
          </div>
        </div>
        <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600">
          <XCircle className="w-6 h-6" />
        </button>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-slate-100 dark:bg-slate-900 h-2">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${((currentQuestionIndex + (isAnswered ? 1 : 0)) / config.questions.length) * 100}%` }}
          className="h-full bg-indigo-600"
        />
      </div>

      {/* Question */}
      <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center max-w-2xl mx-auto w-full">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentQuestionIndex}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="w-full"
          >
            <h2 className="text-2xl md:text-3xl font-black mb-10 text-center leading-tight">
              {currentQuestion.question}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {currentQuestion.options.map((option, index) => {
                let statusClass = "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-indigo-500";
                if (isAnswered) {
                  if (index === currentQuestion.correctAnswer) statusClass = "bg-green-500 text-white border-green-500 shadow-lg shadow-green-200";
                  else if (index === selectedOption) statusClass = "bg-red-500 text-white border-red-500 shadow-lg shadow-red-200";
                  else statusClass = "bg-slate-50 dark:bg-slate-900 border-slate-100 dark:border-slate-800 opacity-50";
                }

                return (
                  <button
                    key={index}
                    disabled={isAnswered}
                    onClick={() => handleOptionClick(index)}
                    className={`p-6 rounded-[2rem] border-2 text-left font-black transition-all ${statusClass}`}
                  >
                    <div className="flex items-center gap-4">
                      <span className="w-8 h-8 rounded-full border-2 border-white/30 flex items-center justify-center shrink-0">
                        {String.fromCharCode(65 + index)}
                      </span>
                      {option}
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer */}
      <div className="p-6 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 backdrop-blur">
        <div className="max-w-2xl mx-auto flex justify-between items-center">
          <div className="text-slate-500">
            {isAnswered && (
              <span className={`font-black uppercase tracking-widest text-xs ${selectedOption === currentQuestion.correctAnswer ? 'text-green-500' : 'text-red-500'}`}>
                {selectedOption === currentQuestion.correctAnswer ? '¡Correcto!' : 'Oh no, incorrecto'}
              </span>
            )}
          </div>
          <button
            disabled={!isAnswered}
            onClick={handleNext}
            className={`px-8 py-4 rounded-2xl font-black flex items-center gap-2 transition-all ${isAnswered ? 'bg-indigo-600 text-white shadow-xl hover:scale-105' : 'bg-slate-200 text-slate-400 grayscale cursor-not-allowed'}`}
          >
            {isLastQuestion ? 'Finalizar Trivia' : 'Siguiente Pregunta'} <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
