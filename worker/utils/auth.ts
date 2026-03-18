import { SignJWT, jwtVerify } from "jose";
import type { AuthUser } from "../types";

const encoder = new TextEncoder();
const PBKDF2_ITERATIONS = 100000;

export const hashPassword = async (password: string) => {
	const salt = crypto.getRandomValues(new Uint8Array(16));
	const key = await crypto.subtle.importKey(
		"raw",
		encoder.encode(password),
		{ name: "PBKDF2" },
		false,
		["deriveBits"]
	);
	const derivedBits = await crypto.subtle.deriveBits(
		{
			name: "PBKDF2",
			salt,
			iterations: PBKDF2_ITERATIONS,
			hash: "SHA-256",
		},
		key,
		256
	);
	const hash = new Uint8Array(derivedBits);
	return `${toBase64(salt)}:${toBase64(hash)}`;
};

export const verifyPassword = async (password: string, stored: string) => {
	const [saltB64, hashB64] = stored.split(":");
	if (!saltB64 || !hashB64) {
		return false;
	}
	const salt = fromBase64(saltB64);
	const key = await crypto.subtle.importKey(
		"raw",
		encoder.encode(password),
		{ name: "PBKDF2" },
		false,
		["deriveBits"]
	);
	const derivedBits = await crypto.subtle.deriveBits(
		{
			name: "PBKDF2",
			salt,
			iterations: PBKDF2_ITERATIONS,
			hash: "SHA-256",
		},
		key,
		256
	);
	const hash = new Uint8Array(derivedBits);
	return timingSafeEqual(hashB64, toBase64(hash));
};

export const signToken = async (secret: string, user: AuthUser) => {
	return new SignJWT({ username: user.username, email: user.email })
		.setProtectedHeader({ alg: "HS256" })
		.setSubject(String(user.id))
		.setIssuedAt()
		.setExpirationTime("7d")
		.sign(encoder.encode(secret));
};

export const verifyToken = async (secret: string, token: string) => {
	const result = await jwtVerify(token, encoder.encode(secret));
	return result.payload;
};

const toBase64 = (bytes: Uint8Array) => {
	let binary = "";
	for (const byte of bytes) {
		binary += String.fromCharCode(byte);
	}
	return btoa(binary);
};

const fromBase64 = (value: string) => {
	const binary = atob(value);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i += 1) {
		bytes[i] = binary.charCodeAt(i);
	}
	return bytes;
};

const timingSafeEqual = (left: string, right: string) => {
	if (left.length !== right.length) {
		return false;
	}
	let result = 0;
	for (let i = 0; i < left.length; i += 1) {
		result |= left.charCodeAt(i) ^ right.charCodeAt(i);
	}
	return result === 0;
};
