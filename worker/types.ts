export type AuthUser = {
	id: number;
	email: string;
	username: string;
};

export type AppBindings = {
	Bindings: Env;
	Variables: {
		user: AuthUser;
	};
};
