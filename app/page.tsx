'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { UpskillInputs, UpskillPlan, ApiError } from '@/lib/types';
import { saveInputs, savePlan } from '@/lib/storage';
import QuizFlow from '@/app/components/QuizFlow';

const SKILL_OPTIONS = [
  'Java',
  'Python',
  'SQL',
  'Spring Boot',
  'Microservices',
  'AWS',
  'Docker',
  'Kubernetes',
  'System Design',
  'Data Structures',
  'ML Basics',
  'GenAI Basics',
];

// Target role is now free-text with suggestions; remove fixed list

const STUDY_TIMES = ['Morning', 'Evening', 'Flexible'];
const LOW_ENERGY_TIMES = ['6 PM', '7 PM', '8 PM', '9 PM', 'No constraint'];
const WEEKEND_AVAILABILITY = ['0 hrs', '1-2 hrs', '3-4 hrs', '5+ hrs'];

export default function LandingPage() {
  const router = useRouter();

  // Form state
  const [fullName, setFullName] = useState('');
  const [currentRole, setCurrentRole] = useState('');
  const [roleSuggestions, setRoleSuggestions] = useState<string[]>([]);
  const [targetRoleSuggestions, setTargetRoleSuggestions] = useState<string[]>([]);
  const [yearsExperience, setYearsExperience] = useState<number>(3);
  const [currentSkills, setCurrentSkills] = useState<string[]>([]);
  const [customSkill, setCustomSkill] = useState('');
  const [targetGoal, setTargetGoal] = useState('');
  const [weeklyHours, setWeeklyHours] = useState<number>(5);
  const [commuteMinutesPerDay, setCommuteMinutesPerDay] = useState<number>(30);
  const [preferredStudyTime, setPreferredStudyTime] = useState('');
  const [lowEnergyAfter, setLowEnergyAfter] = useState('');
  const [weekendAvailability, setWeekendAvailability] = useState('');
  const [notes, setNotes] = useState('');

  // UI state
  const [showQuiz, setShowQuiz] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [loadingTargetSuggestions, setLoadingTargetSuggestions] = useState(false);

  const toggleSkill = (skill: string) => {
    setCurrentSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const addCustomSkill = () => {
    const trimmed = customSkill.trim();
    if (trimmed && !currentSkills.includes(trimmed)) {
      setCurrentSkills((prev) => [...prev, trimmed]);
      setCustomSkill('');
    }
  };

  const removeSkill = (skill: string) => {
    setCurrentSkills((prev) => prev.filter((s) => s !== skill));
  };

  const getRoleSuggestions = async (partialRole: string) => {
    if (!partialRole.trim() || partialRole.length < 2) {
      setRoleSuggestions([]);
      return;
    }

    setLoadingSuggestions(true);
    try {
      const response = await fetch('/api/suggest-roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleInput: partialRole.trim() }),
      });

      const data = await response.json();
      if (response.ok && Array.isArray(data.suggestions)) {
        setRoleSuggestions(data.suggestions);
      }
    } catch (error) {
      console.error('Error getting role suggestions:', error);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const handleRoleChange = (value: string) => {
    setCurrentRole(value);
    getRoleSuggestions(value);
  };

  const handleQuizComplete = (quizAnswers: Record<string, string | string[]>) => {
    setCurrentRole(quizAnswers.current_role as string);
    setTargetGoal(quizAnswers.career_goal as string);
    const availabilityMap: Record<string, number> = { '0_3': 2, '3_5': 4, '5_10': 7, '10_plus': 15 };
    setWeeklyHours(availabilityMap[quizAnswers.availability as string] || 5);
    setShowQuiz(false);
  };

  const getTargetRoleSuggestions = async (partialRole: string) => {
    if (!partialRole.trim() || partialRole.length < 2) {
      setTargetRoleSuggestions([]);
      return;
    }

    setLoadingTargetSuggestions(true);
    try {
      const response = await fetch('/api/suggest-roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleInput: partialRole.trim() }),
      });

      const data = await response.json();
      if (response.ok && Array.isArray(data.suggestions)) {
        setTargetRoleSuggestions(data.suggestions);
      }
    } catch (error) {
      console.error('Error getting target role suggestions:', error);
    } finally {
      setLoadingTargetSuggestions(false);
    }
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!fullName.trim()) errors.fullName = 'Full name is required';
    if (!currentRole.trim()) errors.currentRole = 'Current role is required';
    if (!targetGoal.trim()) errors.targetGoal = 'Please enter a target role';
    if (!preferredStudyTime) errors.preferredStudyTime = 'Please select study time';
    if (!lowEnergyAfter) errors.lowEnergyAfter = 'Please select low energy time';
    if (!weekendAvailability) errors.weekendAvailability = 'Please select weekend availability';
    if (yearsExperience < 0 || yearsExperience > 30) {
      errors.yearsExperience = 'Years must be 0-30';
    }
    if (weeklyHours < 0 || weeklyHours > 20) {
      errors.weeklyHours = 'Weekly hours must be 0-20';
    }
    if (commuteMinutesPerDay < 0 || commuteMinutesPerDay > 240) {
      errors.commuteMinutesPerDay = 'Commute must be 0-240 minutes';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setValidationErrors({});

    if (!validateForm()) {
      return;
    }

    const inputs: UpskillInputs = {
      fullName: fullName.trim(),
      currentRole: currentRole.trim(),
      yearsExperience,
      currentSkills,
      targetGoal: targetGoal.trim(),
      weeklyHours,
      commuteMinutesPerDay,
      preferredStudyTime,
      lowEnergyAfter,
      weekendAvailability,
      notes: notes.trim() || undefined,
    };

    setLoading(true);

    try {
      const response = await fetch('/api/generate-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(inputs),
      });

      const data = await response.json();

      if (!response.ok) {
        const errorData = data as ApiError;
        setErrorMessage(errorData.error || 'Failed to generate plan');
        setLoading(false);
        return;
      }

      const plan = data as UpskillPlan;

      // Save to localStorage
      saveInputs(inputs);
      savePlan(plan);

      // Navigate to plan page
      router.push('/plan');
    } catch (error) {
      console.error('Error:', error);
      setErrorMessage('Network error. Please try again.');
      setLoading(false);
    }
  };

  if (showQuiz) {
    return <QuizFlow onComplete={handleQuizComplete} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-5xl font-bold bg-gradient-to-r from-purple-400 via-pink-400 to-purple-400 bg-clip-text text-transparent mb-4 animate-pulse">
            Refine Your Roadmap
          </h1>
          <p className="text-xl text-gray-300 mb-2">
            ✨ You completed the quiz! Let's fine-tune your personalized plan.
          </p>
          <div className="h-1 w-20 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full"></div>
        </div>

        <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl shadow-2xl p-8 border border-purple-500/10 hover:border-purple-500/30 transition-all">
          {errorMessage && (
            <div className="bg-red-500/20 border border-red-500/50 text-red-200 px-6 py-4 rounded-lg mb-6 backdrop-blur-sm">
              ⚠️ {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Full Name */}
            <div>
              <label className="block text-sm font-bold text-purple-300 mb-2 uppercase tracking-wider">
                Full Name *
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-4 py-3 bg-slate-700 border border-purple-500/30 text-white rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all placeholder-gray-400"
                placeholder="John Doe"
              />
              {validationErrors.fullName && (
                <p className="text-red-600 text-sm mt-1">{validationErrors.fullName}</p>
              )}
            </div>

            {/* Current Role */}
            <div>
              <label className="block text-sm font-bold text-purple-300 mb-2 uppercase tracking-wider">
                Current Role *
              </label>
              <input
                type="text"
                value={currentRole}
                onChange={(e) => handleRoleChange(e.target.value)}
                className="w-full px-4 py-3 bg-slate-700 border border-purple-500/30 text-white rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all placeholder-gray-400"
                placeholder="Backend Engineer"
              />
              {loadingSuggestions && (
                <p className="text-purple-300 text-sm mt-2">Getting suggestions...</p>
              )}
              {roleSuggestions.length > 0 && (
                <div className="mt-3 p-3 bg-slate-700 border border-purple-500/30 rounded-lg">
                  <p className="text-sm font-medium text-purple-300 mb-2">Similar Roles:</p>
                  <div className="flex flex-wrap gap-2">
                    {roleSuggestions.map((suggestion, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setCurrentRole(suggestion);
                          setRoleSuggestions([]);
                        }}
                        className="text-sm px-3 py-1 bg-purple-600 border border-purple-400 text-white rounded hover:bg-purple-500 transition"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {validationErrors.currentRole && (
                <p className="text-red-400 text-sm mt-1">{validationErrors.currentRole}</p>
              )}
            </div>

            {/* Years Experience */}
            <div>
              <label className="block text-sm font-bold text-purple-300 mb-2 uppercase tracking-wider">
                Years of Experience *
              </label>
              <input
                type="number"
                value={yearsExperience}
                onChange={(e) => setYearsExperience(Number(e.target.value))}
                className="w-full px-4 py-3 bg-slate-700 border border-purple-500/30 text-white rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all placeholder-gray-400"
                min="0"
                max="30"
              />
              {validationErrors.yearsExperience && (
                <p className="text-red-400 text-sm mt-1">{validationErrors.yearsExperience}</p>
              )}
            </div>

            {/* Current Skills */}
            <div>
              <label className="block text-sm font-bold text-purple-300 mb-2 uppercase tracking-wider">
                Current Skills
              </label>
              <div className="flex flex-wrap gap-2 mb-3">
                {SKILL_OPTIONS.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => toggleSkill(skill)}
                    className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                      currentSkills.includes(skill)
                        ? 'bg-purple-600 text-white'
                        : 'bg-slate-600 text-gray-200 hover:bg-slate-500'
                    }`}
                  >
                    {skill}
                  </button>
                ))}
              </div>

              {/* Custom Skill Input */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customSkill}
                  onChange={(e) => setCustomSkill(e.target.value)}
                  placeholder="Add custom skill"
                  className="flex-1 px-4 py-3 bg-slate-700 border border-purple-500/30 text-white rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all placeholder-gray-400"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomSkill();
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={addCustomSkill}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium"
                >
                  Add
                </button>
              </div>

              {/* Selected Skills */}
              {currentSkills.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {currentSkills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm"
                    >
                      {skill}
                      <button
                        type="button"
                        onClick={() => removeSkill(skill)}
                        className="text-blue-600 hover:text-blue-800"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Target Goal (free text with suggestions) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Target Role *
              </label>
              <input
                type="text"
                value={targetGoal}
                onChange={(e) => {
                  setTargetGoal(e.target.value);
                  getTargetRoleSuggestions(e.target.value);
                }}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="e.g., Associate Product Manager"
              />
              {loadingTargetSuggestions && (
                <p className="text-blue-600 text-sm mt-2">Getting role suggestions...</p>
              )}
              {targetRoleSuggestions.length > 0 && (
                <div className="mt-3 p-3 bg-blue-50 rounded-lg">
                  <p className="text-sm font-medium text-gray-700 mb-2">Suggested Target Roles:</p>
                  <div className="flex flex-wrap gap-2">
                    {targetRoleSuggestions.map((suggestion, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setTargetGoal(suggestion);
                          setTargetRoleSuggestions([]);
                        }}
                        className="text-sm px-3 py-1 bg-white border border-blue-300 rounded hover:bg-blue-100 transition"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {validationErrors.targetGoal && (
                <p className="text-red-600 text-sm mt-1">{validationErrors.targetGoal}</p>
              )}
            </div>

            {/* Weekly Hours */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Weekly Study Hours (0-20) *
              </label>
              <input
                type="number"
                value={weeklyHours}
                onChange={(e) => setWeeklyHours(Number(e.target.value))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                min="0"
                max="20"
              />
              {validationErrors.weeklyHours && (
                <p className="text-red-600 text-sm mt-1">{validationErrors.weeklyHours}</p>
              )}
            </div>

            {/* Commute Minutes */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Commute Minutes Per Day (0-240) *
              </label>
              <input
                type="number"
                value={commuteMinutesPerDay}
                onChange={(e) => setCommuteMinutesPerDay(Number(e.target.value))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                min="0"
                max="240"
              />
              {validationErrors.commuteMinutesPerDay && (
                <p className="text-red-600 text-sm mt-1">{validationErrors.commuteMinutesPerDay}</p>
              )}
            </div>

            {/* Preferred Study Time */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Preferred Study Time *
              </label>
              <select
                value={preferredStudyTime}
                onChange={(e) => setPreferredStudyTime(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Select time</option>
                {STUDY_TIMES.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
              {validationErrors.preferredStudyTime && (
                <p className="text-red-600 text-sm mt-1">{validationErrors.preferredStudyTime}</p>
              )}
            </div>

            {/* Low Energy After */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Low Energy After *
              </label>
              <select
                value={lowEnergyAfter}
                onChange={(e) => setLowEnergyAfter(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Select time</option>
                {LOW_ENERGY_TIMES.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
              {validationErrors.lowEnergyAfter && (
                <p className="text-red-600 text-sm mt-1">{validationErrors.lowEnergyAfter}</p>
              )}
            </div>

            {/* Weekend Availability */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Weekend Availability *
              </label>
              <select
                value={weekendAvailability}
                onChange={(e) => setWeekendAvailability(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Select availability</option>
                {WEEKEND_AVAILABILITY.map((avail) => (
                  <option key={avail} value={avail}>
                    {avail}
                  </option>
                ))}
              </select>
              {validationErrors.weekendAvailability && (
                <p className="text-red-600 text-sm mt-1">{validationErrors.weekendAvailability}</p>
              )}
            </div>

            {/* Notes */}
            <div>
              <label className="block text-sm font-bold text-purple-300 mb-2 uppercase tracking-wider">
                Additional Notes
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
                className="w-full px-4 py-3 bg-slate-700 border border-purple-500/30 text-white rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all placeholder-gray-400"
                placeholder="Any specific goals, constraints, or preferences..."
              />
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 disabled:cursor-not-allowed text-white py-4 px-6 rounded-lg font-bold text-lg transition-all duration-200 transform hover:scale-105 shadow-lg hover:shadow-2xl"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="animate-spin">⚡</span>
                  Generating Your AI Plan...
                </span>
              ) : (
                '🚀 Generate My Personalized Plan'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
