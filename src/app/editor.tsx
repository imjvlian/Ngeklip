import { Redirect, router } from "expo-router";
import { useRef, useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { editorSession } from "../editor-session";
import Editor from "../screens/editor";
import { useAppearance } from "../screens/ui";

export default function EditorRoute() {
  const { s } = useAppearance();
  const [session] = useState(() => editorSession.getState().current);
  const closing = useRef(false);
  if (!session) return <Redirect href="/" />;

  function close() {
    if (closing.current || !session) return;
    closing.current = true;
    editorSession.setState({ current: null });
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  return (
    <SafeAreaView style={s.page}>
      <Editor
        uri={session.uri}
        selection={session.selection}
        startInAI={session.startInAI}
        preset={session.preset}
        editTemplate={session.editTemplate}
        fileName={session.fileName}
        downloaded={!!session.downloaded}
        original={session.project?.data ?? session.downloaded}
        id={session.project?.id}
        close={close}
      />
    </SafeAreaView>
  );
}
