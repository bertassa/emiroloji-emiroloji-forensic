"use client"

import { createContext, useContext, useState, useEffect, type ReactNode } from "react"
import { api } from "./api"
import type { UserInfo } from "./types"

interface AuthContextType {
  user: UserInfo | null
  loading: boolean
  signIn: (username: string, password: string) => Promise<{ success: boolean; error?: string }>
  signOut: () => void
  hasRole: (role: string) => boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Check if user is already logged in
    try {
      const token = localStorage.getItem("accessToken")
      const userData = localStorage.getItem("user")

      if (token && userData) {
        try {
          const parsedUser = JSON.parse(userData)
          setUser(parsedUser)
          console.log("[AuthContext] Restored user from localStorage:", parsedUser.username)
        } catch (parseError) {
          console.error("[AuthContext] Error parsing user data:", parseError)
          localStorage.removeItem("user")
          localStorage.removeItem("accessToken")
          localStorage.removeItem("refreshToken")
        }
      }
    } catch (error) {
      console.error("[AuthContext] Error in useEffect:", error)
    } finally {
      setLoading(false)
    }
  }, [])

  const signIn = async (username: string, password: string) => {
    try {
      console.log("[AuthContext] Attempting sign in for user:", username)
      const response = await api.signIn(username, password)

      console.log("[AuthContext] Sign in response:", response)

      if (response.error) {
        console.error("[AuthContext] Sign in error:", response.error)
        return { success: false, error: response.error }
      }

      if (response.data) {
        console.log("[AuthContext] Sign in successful, storing tokens and user data")
        
        try {
          // Validate required fields
          if (!response.data.user || !response.data.user.id || !response.data.user.username) {
            throw new Error("Invalid user data received from server")
          }
          
          // Handle potential null/undefined lastLogin and ensure all required fields exist
          const userData: UserInfo = {
            id: response.data.user.id,
            username: response.data.user.username,
            email: response.data.user.email || "",
            firstName: response.data.user.firstName || "",
            lastName: response.data.user.lastName || "",
            status: response.data.user.status || "ACTIVE",
            roles: Array.isArray(response.data.user.roles) ? response.data.user.roles : [],
            twoFactorEnabled: response.data.user.twoFactorEnabled || false,
            lastLogin: response.data.user.lastLogin || null,
          }
          
          // Store tokens and user data
          localStorage.setItem("accessToken", response.data.accessToken)
          localStorage.setItem("refreshToken", response.data.refreshToken)
          localStorage.setItem("user", JSON.stringify(userData))
          
          // Update state after storing to localStorage
          setUser(userData)
          
          console.log("[AuthContext] User data stored successfully:", userData.username)
          return { success: true }
        } catch (storageError) {
          console.error("[AuthContext] Error storing user data:", storageError)
          return { success: false, error: "Failed to save login information: " + (storageError instanceof Error ? storageError.message : "Unknown error") }
        }
      }

      console.error("[AuthContext] No data and no error in response")
      return { success: false, error: "Unknown error: No data received" }
    } catch (error) {
      console.error("[AuthContext] Exception during sign in:", error)
      const errorMessage = error instanceof Error ? error.message : "An unexpected error occurred"
      return { success: false, error: errorMessage }
    }
  }

  const signOut = () => {
    api.clearAuth()
    setUser(null)
  }

  const hasRole = (role: string) => {
    return user?.roles?.includes(role) || false
  }

  return <AuthContext.Provider value={{ user, loading, signIn, signOut, hasRole }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
