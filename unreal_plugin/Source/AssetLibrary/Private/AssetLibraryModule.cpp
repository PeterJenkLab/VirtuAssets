#include "AssetLibraryModule.h"
#include "AssetLibraryWidget.h"
#include "ToolMenus.h"
#include "LevelEditor.h"
#include "WorkspaceMenuStructure.h"
#include "Framework/Docking/TabManager.h"
#include "Widgets/Docking/SDockTab.h"

#define LOCTEXT_NAMESPACE "FAssetLibraryModule"

const FName FAssetLibraryModule::AssetLibraryTabName = FName("AssetLibrary");

void FAssetLibraryModule::StartupModule()
{
    // Register the tab spawner
    FGlobalTabmanager::Get()->RegisterNomadTabSpawner(AssetLibraryTabName, FOnSpawnTab::CreateRaw(this, &FAssetLibraryModule::OnSpawnAssetLibraryTab))
        .SetDisplayName(LOCTEXT("FAssetLibraryTabTitle", "Asset Library"))
        .SetMenuType(ETabSpawnerMenuType::Enabled)
        .SetGroup(WorkspaceMenu::GetMenuStructure().GetToolsCategory());

    // Register menu entries
    UToolMenus::RegisterStartupCallback(FSimpleMulticastDelegate::FDelegate::CreateRaw(this, &FAssetLibraryModule::RegisterMenus));
}

void FAssetLibraryModule::ShutdownModule()
{
    UToolMenus::UnRegisterStartupCallback(this);
    UToolMenus::UnregisterOwner(this);
    FGlobalTabmanager::Get()->UnregisterNomadTabSpawner(AssetLibraryTabName);
}

TSharedRef<SDockTab> FAssetLibraryModule::OnSpawnAssetLibraryTab(const FSpawnTabArgs& SpawnTabArgs)
{
    return SNew(SDockTab)
        .TabRole(ETabRole::NomadTab)
        [
            SNew(SAssetLibraryWidget)
        ];
}

void FAssetLibraryModule::RegisterMenus()
{
    FToolMenuOwnerScoped OwnerScoped(this);

    // Add to main menu bar
    {
        UToolMenu* MainMenu = UToolMenus::Get()->ExtendMenu("LevelEditor.MainMenu");
        FToolMenuSection& Section = MainMenu->FindOrAddSection("AssetLibrary");
        
        FToolMenuEntry& Entry = Section.AddMenuEntry(
            "AssetLibrary",
            LOCTEXT("AssetLibrary", "Asset Library"),
            LOCTEXT("AssetLibraryTooltip", "Open the Asset Library window"),
            FSlateIcon(),
            FUIAction(FExecuteAction::CreateRaw(this, &FAssetLibraryModule::OpenAssetLibraryWindow))
        );
    }

    // Add to toolbar
    {
        UToolMenu* ToolbarMenu = UToolMenus::Get()->ExtendMenu("LevelEditor.LevelEditorToolBar.PlayToolBar");
        FToolMenuSection& Section = ToolbarMenu->FindOrAddSection("AssetLibrary");
        
        FToolMenuEntry& Entry = Section.AddEntry(FToolMenuEntry::InitToolBarButton(
            "AssetLibrary",
            FUIAction(FExecuteAction::CreateRaw(this, &FAssetLibraryModule::OpenAssetLibraryWindow)),
            LOCTEXT("AssetLibrary", "Asset Library"),
            LOCTEXT("AssetLibraryTooltip", "Open the Asset Library window"),
            FSlateIcon()
        ));
    }
}

void FAssetLibraryModule::OpenAssetLibraryWindow()
{
    FGlobalTabmanager::Get()->TryInvokeTab(AssetLibraryTabName);
}

#undef LOCTEXT_NAMESPACE

IMPLEMENT_MODULE(FAssetLibraryModule, AssetLibrary)