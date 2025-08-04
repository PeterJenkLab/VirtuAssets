using UnrealBuildTool;

public class AssetLibrary : ModuleRules
{
    public AssetLibrary(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = ModuleRules.PCHUsageMode.UseExplicitOrSharedPCHs;

        PublicIncludePaths.AddRange(
            new string[] {
            }
        );

        PrivateIncludePaths.AddRange(
            new string[] {
            }
        );

        PublicDependencyModuleNames.AddRange(
            new string[]
            {
                "Core",
                "CoreUObject",
                "Engine",
                "UnrealEd",
                "EditorStyle",
                "EditorWidgets",
                "ToolMenus",
                "Slate",
                "SlateCore",
                "EditorScriptingUtilities",
                "HTTP",
                "Json",
                "JsonObjectConverter"
            }
        );

        PrivateDependencyModuleNames.AddRange(
            new string[]
            {
                "DesktopPlatform",
                "MainFrame",
                "AssetTools",
                "ContentBrowser",
                "PropertyEditor",
                "LevelEditor",
                "WorkspaceMenuStructure"
            }
        );

        DynamicallyLoadedModuleNames.AddRange(
            new string[]
            {
            }
        );
    }
}