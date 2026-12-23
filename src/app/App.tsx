import { Navigate, Route, Routes } from 'react-router-dom'
import { Home } from '../pages/Home'
import { DailyPage, LibraryQuizPage } from '../pages/QuizPages'
import { PlayerProvider } from './player'

export function App() {
  return (
    <PlayerProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/daily" element={<DailyPage />} />
        <Route path="/quiz/:quizId/:mode" element={<LibraryQuizPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </PlayerProvider>
  )
}
