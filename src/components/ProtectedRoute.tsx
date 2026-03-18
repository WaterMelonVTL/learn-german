import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import type { AuthUser } from "../types";

type ProtectedRouteProps = {
	user: AuthUser | null;
	children: ReactNode;
};

const ProtectedRoute = ({ user, children }: ProtectedRouteProps) => {
	if (!user) {
		return <Navigate to="/auth" replace />;
	}
	return <>{children}</>;
};

export default ProtectedRoute;
