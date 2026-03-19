import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import type { AuthUser } from "../types";
import { ChatLayoutContext } from "./ChatLayoutContext";

type AppShellProps = {
	children: ReactNode;
	user: AuthUser;
	onLogout: () => void;
	streak: number;
};

const navClass = ({ isActive }: { isActive: boolean }) =>
	isActive
		? "rounded-full bg-[var(--green)] px-4 py-2 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5"
		: "rounded-full border border-[var(--blue)]/20 bg-white/90 px-4 py-2 text-sm font-semibold text-blue-600 shadow-sm transition hover:-translate-y-0.5";

const AppShell = ({ children, user, onLogout, streak }: AppShellProps) => {
	const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
	const [isChatOpen, setChatOpen] = useState(false);

	return (
		<ChatLayoutContext.Provider
			value={{
				isChatOpen,
				setChatOpen,
				toggleChat: () => setChatOpen((value) => !value),
			}}
		>
			<div className="min-h-screen bg-white">
				<div className="relative overflow-hidden">
					<div className="pointer-events-none absolute -left-24 top-20 h-56 w-56 rounded-full bg-[var(--yellow)]/40 blur-3xl" />
					<div className="pointer-events-none absolute right-0 top-0 h-64 w-64 rounded-full bg-[var(--green)]/30 blur-3xl" />
					<div className="pointer-events-none absolute right-24 top-48 h-40 w-40 rounded-full bg-[var(--pink)]/40 blur-2xl float-fast" />
				</div>
				<header className="fixed inset-x-0 top-0 z-50 bg-white/95 backdrop-blur">
					<div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:gap-6 sm:px-6">
						<div className="flex min-w-0 items-center gap-3">
							<div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--green)] text-lg font-bold text-white shadow-lg">
								LG
							</div>
							<p className="truncate text-xl font-semibold text-[var(--ink)] sm:text-base">
								Bonjour {user.username}!
							</p>
						</div>
						<div className="flex items-center gap-2">
							<div className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-2xl font-semibold text-orange-600">
								<span>🔥</span>
								<span className="font-bold">{streak}</span>
							</div>
							<button
								className={`inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--blue)]/20 text-blue-600 ${
									isChatOpen ? "bg-blue-50" : "bg-white/90"
								}`}
								aria-label={isChatOpen ? "Fermer le chat IA" : "Ouvrir le chat IA"}
								aria-pressed={isChatOpen}
								type="button"
								onClick={() => setChatOpen((value) => !value)}
							>
								<span className="text-xl">🤖</span>
							</button>
							<button
								className="inline-flex h-10 w-10 items-center justify-center rounded-full text-blue-600 md:hidden"
								aria-label={mobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
								type="button"
								onClick={() => setMobileMenuOpen((value) => !value)}
							>	
								<span className="flex h-6 w-8 flex-col justify-between">
									<span className="block h-1 w-full rounded-full bg-blue-600" />
									<span className="block h-1 w-full rounded-full bg-blue-600" />
									<span className="block h-1 w-full rounded-full bg-blue-600" />
								</span>
							</button>
							<div className="hidden items-center gap-3 md:flex">
								<NavLink to="/practice" className={navClass}>
									Pratique
								</NavLink>
								<NavLink to="/stats" className={navClass}>
									Statistiques
								</NavLink>
								<NavLink to="/mots" className={navClass}>
									Mots
								</NavLink>
								<NavLink to="/debug" className={navClass}>
									Debug
								</NavLink>
								<button
									className="rounded-full border border-[var(--blue)]/20 bg-white/80 px-4 py-2 text-sm font-semibold text-blue-600"
									onClick={onLogout}
								>
									Deconnexion
								</button>
							</div>
						</div>
					</div>
					<div className={`md:hidden ${mobileMenuOpen ? "block" : "hidden"}`}>
						<div className="mx-auto w-full max-w-6xl px-5 pb-5">
							<div className="rounded-3xl border border-[var(--blue)]/10 bg-white/95 p-4 shadow-md">
								<nav className="grid gap-2">
									<NavLink to="/practice" className={navClass} onClick={() => setMobileMenuOpen(false)}>
										Pratique
									</NavLink>
									<NavLink to="/stats" className={navClass} onClick={() => setMobileMenuOpen(false)}>
										Statistiques
									</NavLink>
									<NavLink to="/mots" className={navClass} onClick={() => setMobileMenuOpen(false)}>
										Mots
									</NavLink>
									<NavLink to="/debug" className={navClass} onClick={() => setMobileMenuOpen(false)}>
										Debug
									</NavLink>
									<button
										className="rounded-full border border-[var(--blue)]/20 bg-white/80 px-4 py-2 text-sm font-semibold text-blue-600"
										onClick={() => {
											setMobileMenuOpen(false);
											onLogout();
										}}
									>
										Deconnexion
									</button>
								</nav>
							</div>
						</div>
					</div>
				</header>
				<main className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-16 pt-24 sm:px-6">{children}</main>
			</div>
		</ChatLayoutContext.Provider>
	);
};

export default AppShell;
