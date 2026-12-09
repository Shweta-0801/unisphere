import { createContext, useContext, useState, useEffect } from "react";
import {
  buildSessionProfile,
  getQuickDemoProfile,
  loadStoredAuthSession,
  registerLocalAccount,
  resetLocalAccountPassword,
  saveStoredAuthSession,
  signInLocalAccount
} from "../services/authService";
import { updateTeacherProfile } from "../data/teacherDashboardData";
import { getCanonicalUserId } from "../utils/userIdentity";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = loadStoredAuthSession();
    if (saved) {
      if (!saved.userId) saved.userId = getCanonicalUserId(saved);
      updateTeacherProfile(saved);
    }
    return saved;
  });

  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === "unisphere_auth_user") {
        const refreshed = loadStoredAuthSession();
        if (refreshed) {
          if (!refreshed.userId) refreshed.userId = getCanonicalUserId(refreshed);
          updateTeacherProfile(refreshed);
        }
        setUser(refreshed);
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  useEffect(() => {
    if (user) {
      updateTeacherProfile(user);
    }
  }, [user]);

  const refreshProfile = async () => {
    const saved = loadStoredAuthSession();
    setUser(saved);
    return saved;
  };

  const loginWithPassword = async (identifier, password, requestedRole = "Student") => {
    const profile = await signInLocalAccount({ identifier, password, requestedRole });
    setUser(profile);
    if (profile.role === "Faculty") {
      updateTeacherProfile(profile);
    }
    return profile;
  };

  const registerStudent = async (payload) => {
    const { profile } = await registerLocalAccount({ ...payload, role: "Student" });
    setUser(profile);
    return { requiresEmailConfirmation: false, profile };
  };

  const registerFaculty = async (payload) => {
    const { profile } = await registerLocalAccount({ ...payload, role: "Faculty" });
    setUser(profile);
    updateTeacherProfile(profile);
    return { requiresEmailConfirmation: false, profile };
  };

  const finishPasswordReset = async (identifier, newPassword) => {
    const profile = await resetLocalAccountPassword(identifier, newPassword);
    setUser(profile);
    if (profile.role === "Faculty") {
      updateTeacherProfile(profile);
    }
    return profile;
  };

  const login = (credentials) => {
    const profile = buildSessionProfile(credentials || {});
    setUser(profile);
    updateTeacherProfile(profile);
    saveStoredAuthSession(profile);
    return profile;
  };

  const demoLogin = (name, role = "Student") => {
    const profile = getQuickDemoProfile(role, name);
    setUser(profile);
    updateTeacherProfile(profile);
    saveStoredAuthSession(profile);
    return profile;
  };

  const logout = () => {
    setUser(null);
    saveStoredAuthSession(null);
  };

  const updateUser = (updatedFields) => {
    setUser((prev) => {
      const merged = { ...(prev || {}), ...updatedFields };
      const built = buildSessionProfile(merged);
      const updated = {
        ...built,
        userId: getCanonicalUserId(built)
      };
      updateTeacherProfile(updated);
      saveStoredAuthSession(updated);
      return updated;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isInitialized: true,
        isDemoAuth: true,
        loginWithPassword,
        registerStudent,
        registerFaculty,
        finishPasswordReset,
        refreshProfile,
        login,
        demoLogin,
        logout,
        updateUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    return {
      user: null,
      isAuthenticated: false,
      isInitialized: true,
      isDemoAuth: true,
      loginWithPassword: async () => null,
      registerStudent: async () => null,
      registerFaculty: async () => null,
      finishPasswordReset: async () => null,
      refreshProfile: async () => null,
      login: () => null,
      demoLogin: () => null,
      logout: () => {},
      updateUser: () => {}
    };
  }
  return context;
}
