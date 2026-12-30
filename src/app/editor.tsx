import { Redirect, router } from "expo-router";
import { useRef, useState } from "react";
import { Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { localSource } from "../clip";
import { editorSession } from "../editor-session";
import { localFile } from "../gallery";
import Editor from "../screens/editor";
import { useAppearance } from "../screens/ui";

export default function EditorRoute() {
  const { s } = useAppearance();
  const [session] = useState(() => editorSession.getState().current);
  const closing = useRef(false);
  if (!session) return <Redirect href="/" />;

  function close(saved = false) {
    if (closing.current || !session) return;
    closing.current = true;
    if (
      !saved &&
      !session.project &&
      localSource.safeParse(session.uri).success
    ) {
      try {
        const file = localFile(session.uri);
        if (file.exists) file.delete();
      } catch {
        Alert.alert("Salinan video sementara gagal dihapus.");
      }
    }
    editorSession.setState({ current: null });
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  return (
    <SafeAreaView style={s.page}>
      <Editor
        uri={session.uri}
        preset={session.preset}
        fileName={session.fileName}
        original={session.project?.data}
        id={session.project?.id}
        close={close}
      />
    </SafeAreaView>
  );
}
