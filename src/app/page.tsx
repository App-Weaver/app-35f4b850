import { ChromaLockApp } from "@/components/chroma/ChromaLockApp";
import { getServerSession } from "@/lib/auth/server";

export default async function Home() {
  const session = await getServerSession();
  const initialUser = session
    ? {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
      }
    : null;

  return <ChromaLockApp initialUser={initialUser} />;
}
