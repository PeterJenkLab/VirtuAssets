#pragma once

#include "CoreMinimal.h"
#include "Modules/ModuleManager.h"
#include "Framework/Docking/TabManager.h"

class FAssetLibraryModule : public IModuleInterface
{
public:
    virtual void StartupModule() override;
    virtual void ShutdownModule() override;

    void OpenAssetLibraryWindow();

private:
    TSharedRef<class SDockTab> OnSpawnAssetLibraryTab(const class FSpawnTabArgs& SpawnTabArgs);
    void RegisterMenus();

    static const FName AssetLibraryTabName;
};