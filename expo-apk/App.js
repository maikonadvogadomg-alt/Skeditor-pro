import { WebView } from "react-native-webview";
import { View, StatusBar } from "react-native";

export default function App() {
  return (
    <View style={{ flex: 1 }}>
      <StatusBar barStyle="light-content" backgroundColor="#0d1117" />
      <WebView
        source={{ uri: "https://032d6f37-a596-436b-b0c1-bdd4204e6ea8-00-237sehqwi7yfz.picard.replit.dev/sk-editor" }}
        style={{ flex: 1 }}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        originWhitelist={["*"]}
      />
    </View>
  );
}
