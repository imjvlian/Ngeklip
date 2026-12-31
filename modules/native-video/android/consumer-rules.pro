# ML Kit discovers registrars by name from manifest metadata and creates them
# via reflection. R8 full mode can keep the class but remove its constructor.
-keep class com.google.mlkit.** implements com.google.firebase.components.ComponentRegistrar {
    public <init>();
}
