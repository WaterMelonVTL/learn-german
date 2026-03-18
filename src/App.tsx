import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import api from './api'
import AppShell from './components/AppShell'
import ProtectedRoute from './components/ProtectedRoute'
import AuthPage from './pages/AuthPage'
import DebugPage from './pages/DebugPage'
import MotsPage from './pages/MotsPage'
import PracticePage from './pages/PracticePage'
import StatsPage from './pages/StatsPage'
import type { AuthUser } from './types'

type SummaryResponse = {
	streak?: {
		streakCurrent?: number
	}
}

function App() {
	const [user, setUser] = useState<AuthUser | null>(() => api.getUser())
	const [streak, setStreak] = useState(0)

	useEffect(() => {
		if (!user) {
			return
		}
		api
			.get<SummaryResponse>('/stats/summary')
			.then((data) => {
				setStreak(data?.streak?.streakCurrent ?? 0)
			})
			.catch(() => setStreak(0))
	}, [user])

	const onLogout = () => {
		api.setToken(null)
		api.setUser(null)
		setUser(null)
	}

	const token = api.getToken() ?? ''

	return (
		<Routes>
			<Route
				path="/auth"
				element={user ? <Navigate to="/practice" replace /> : <AuthPage onAuth={setUser} />}
			/>
			<Route
				path="/practice"
				element={
					<ProtectedRoute user={user}>
						<AppShell user={user!} streak={streak} onLogout={onLogout}>
							<PracticePage token={token} />
						</AppShell>
					</ProtectedRoute>
				}
			/>
			<Route
				path="/mots"
				element={
					<ProtectedRoute user={user}>
						<AppShell user={user!} streak={streak} onLogout={onLogout}>
							<MotsPage />
						</AppShell>
					</ProtectedRoute>
				}
			/>
			<Route
				path="/stats"
				element={
					<ProtectedRoute user={user}>
						<AppShell user={user!} streak={streak} onLogout={onLogout}>
							<StatsPage />
						</AppShell>
					</ProtectedRoute>
				}
			/>
			<Route
				path="/debug"
				element={
					<ProtectedRoute user={user}>
						<AppShell user={user!} streak={streak} onLogout={onLogout}>
							<DebugPage />
						</AppShell>
					</ProtectedRoute>
				}
			/>
			<Route path="/" element={<Navigate to={user ? '/practice' : '/auth'} replace />} />
			<Route path="*" element={<Navigate to={user ? '/practice' : '/auth'} replace />} />
		</Routes>
	)
}

export default App
