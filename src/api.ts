import type { AuthUser } from "./types";

const baseUrl = "/api";

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

const getToken = () => {
	return localStorage.getItem("auth_token");
};

const setToken = (token: string | null) => {
	if (token) {
		localStorage.setItem("auth_token", token);
	} else {
		localStorage.removeItem("auth_token");
	}
};

const setUser = (user: AuthUser | null) => {
	if (user) {
		localStorage.setItem("auth_user", JSON.stringify(user));
	} else {
		localStorage.removeItem("auth_user");
	}
};

const getUser = (): AuthUser | null => {
	const raw = localStorage.getItem("auth_user");
	if (!raw) {
		return null;
	}
	try {
		return JSON.parse(raw) as AuthUser;
	} catch {
		return null;
	}
};

const request = async <TResponse>(method: HttpMethod, path: string, data?: unknown): Promise<TResponse> => {
	const headers: Record<string, string> = { "Content-Type": "application/json" };
	const token = getToken();
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}

	const response = await fetch(`${baseUrl}${path}`, {
		method,
		headers,
		body: data ? JSON.stringify(data) : undefined,
	});

	const payload = (await response.json().catch(() => null)) as { error?: string } | TResponse | null;
	if (!response.ok) {
		const message = payload && typeof payload === "object" && "error" in payload ? payload.error : null;
		throw new Error(message ?? "Request failed");
	}
	return payload as TResponse;
};

const api = {
	getToken,
	setToken,
	setUser,
	getUser,
	get: <TResponse>(path: string) => request<TResponse>("GET", path),
	post: <TResponse>(path: string, data: unknown) => request<TResponse>("POST", path, data),
	put: <TResponse>(path: string, data: unknown) => request<TResponse>("PUT", path, data),
	del: <TResponse>(path: string) => request<TResponse>("DELETE", path),
};

export default api;
