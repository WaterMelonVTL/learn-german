export const isNonEmptyString = (value: unknown): value is string => {
	return typeof value === "string" && value.trim().length > 0;
};

export const parseTags = (value: unknown) => {
	if (Array.isArray(value)) {
		return value.filter((item) => typeof item === "string" && item.trim().length > 0);
	}
	if (typeof value === "string") {
		return value
			.split(",")
			.map((item) => item.trim())
			.filter((item) => item.length > 0);
	}
	return [] as string[];
};

export const serializeJsonField = (value: unknown) => {
	if (value === undefined || value === null) {
		return null;
	}
	if (typeof value === "string") {
		return value.trim().length > 0 ? value : null;
	}
	return JSON.stringify(value);
};
