"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { MatrixUser } from "@/lib/types";

interface AuthState {
  firebaseUser: FirebaseUser | null;
  matrixUser: MatrixUser | null;
  loading: boolean;
}

export function useAuth(): AuthState {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [matrixUser, setMatrixUser] = useState<MatrixUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);

      if (!user || !user.email) {
        setMatrixUser(null);
        setLoading(false);
        return;
      }

      // Document ID in "users" is the member's email (lowercased)
      const docRef = doc(db, "users", user.email.toLowerCase());
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        setMatrixUser(null);
      } else {
        setMatrixUser({ id: docSnap.id, ...docSnap.data() } as MatrixUser);
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return { firebaseUser, matrixUser, loading };
}