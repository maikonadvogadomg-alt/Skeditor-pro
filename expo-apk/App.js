import { StatusBar } from "expo-status-bar";
import { StyleSheet, View, BackHandler } from "react-native";
import { WebView } from "react-native-webview";
import { useRef, useEffect } from "react";

const APP_URL = "https://032d6f37-a596-436b-b0c1-bdd4204e6ea8-00-237sehqwi7yfz.picard.replit.dev/sk-editor";

export default function App() {
  const webViewRef = useRef(null);
  const canGoBack = useRef(false);

  useEffect(() => {
    const onBack = () => {
      if (canGoBack.current && webViewRef.current) {
        webViewRef.current.goBack();
        return true;
      }
      return false;
    };
    BackHandler.addEventListener("hardwareBackPress", onBack);
    return () => BackHandler.removeEventListener("hardwareBackPress", onBack);
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar style="light" backgroundColor="#0d1117" />
      <WebView
        ref={webViewRef}
        source={{ uri: APP_URL }}
        style={styles.webview}
        onNavigationStateChange={(state) => {
          canGoBack.current = state.canGoBack;
        }}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mixedContentMode="always"
        allowsFullscreenVideo
        startInLoadingState={false}
        originWhitelist={["*"]}
        userAgent="MaikonJuridicoPro/1.0 Android"
        onError={(e) => console.warn("WebView error:", e.nativeEvent)}
        onHttpError={(e) => console.warn("HTTP error:", e.nativeEvent.statusCode)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0d1117",
  },
  webview: {
    flex: 1,
    backgroundColor: "#0d1117",
  },
});
