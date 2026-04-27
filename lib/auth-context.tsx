"use client"

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile as updateFirebaseProfile,
  type User,
} from "firebase/auth"
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore"
import { auth, db } from "@/lib/firebase"

export interface UserProfile {
  uid: string
  email: string
  fullName: string
  phone: string
  address: string
  city: string
  zipCode: string
  createdAt?: unknown
  updatedAt?: unknown
}

type EditableProfile = Omit<UserProfile, "uid" | "createdAt" | "updatedAt">

interface AuthContextType {
  user: User | null
  profile: UserProfile | null
  loading: boolean
  signUp: (email: string, password: string, profile: Partial<EditableProfile>) => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  logOut: () => Promise<void>
  updateUserProfile: (profile: Partial<EditableProfile>) => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

function profileFromUser(user: User): UserProfile {
  return {
    uid: user.uid,
    email: user.email ?? "",
    fullName: user.displayName ?? "",
    phone: "",
    address: "",
    city: "",
    zipCode: "",
  }
}

async function loadOrCreateUserProfile(user: User): Promise<UserProfile> {
  const userRef = doc(db, "users", user.uid)
  const userSnap = await getDoc(userRef)

  if (userSnap.exists()) {
    return { ...profileFromUser(user), ...userSnap.data(), uid: user.uid } as UserProfile
  }

  const newProfile = profileFromUser(user)

  await setDoc(userRef, {
    ...newProfile,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })

  return newProfile
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser)

      if (!firebaseUser) {
        setProfile(null)
        setLoading(false)
        return
      }

      try {
        const loadedProfile = await loadOrCreateUserProfile(firebaseUser)
        setProfile(loadedProfile)
      } catch (error) {
        console.error("Failed to load account profile", error)
        setProfile(profileFromUser(firebaseUser))
      } finally {
        setLoading(false)
      }
    })

    return () => unsubscribe()
  }, [])

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      profile,
      loading,
      signUp: async (email, password, profileData) => {
        const credential = await createUserWithEmailAndPassword(auth, email, password)
        const fullName = profileData.fullName?.trim() ?? ""

        if (fullName) {
          await updateFirebaseProfile(credential.user, { displayName: fullName })
        }

        const newProfile: UserProfile = {
          uid: credential.user.uid,
          email,
          fullName,
          phone: profileData.phone ?? "",
          address: profileData.address ?? "",
          city: profileData.city ?? "",
          zipCode: profileData.zipCode ?? "",
        }

        await setDoc(doc(db, "users", credential.user.uid), {
          ...newProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })

        setProfile(newProfile)
      },
      signIn: async (email, password) => {
        await signInWithEmailAndPassword(auth, email, password)
      },
      logOut: async () => {
        await signOut(auth)
      },
      updateUserProfile: async (profileData) => {
        if (!auth.currentUser) {
          throw new Error("No signed-in user")
        }

        const cleanedProfile = {
          email: profileData.email ?? auth.currentUser.email ?? "",
          fullName: profileData.fullName?.trim() ?? "",
          phone: profileData.phone ?? "",
          address: profileData.address ?? "",
          city: profileData.city ?? "",
          zipCode: profileData.zipCode ?? "",
        }

        if (cleanedProfile.fullName && cleanedProfile.fullName !== auth.currentUser.displayName) {
          await updateFirebaseProfile(auth.currentUser, { displayName: cleanedProfile.fullName })
        }

        await setDoc(
          doc(db, "users", auth.currentUser.uid),
          {
            uid: auth.currentUser.uid,
            ...cleanedProfile,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        )

        setProfile((currentProfile) => ({
          uid: auth.currentUser!.uid,
          email: auth.currentUser!.email ?? cleanedProfile.email,
          fullName: "",
          phone: "",
          address: "",
          city: "",
          zipCode: "",
          ...currentProfile,
          ...cleanedProfile,
        }))
      },
    }),
    [loading, profile, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }

  return context
}
