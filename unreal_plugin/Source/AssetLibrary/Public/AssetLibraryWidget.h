#pragma once

#include "CoreMinimal.h"
#include "Widgets/SCompoundWidget.h"
#include "Widgets/Layout/SScrollBox.h"
#include "Widgets/Input/SEditableTextBox.h"
#include "Widgets/Text/STextBlock.h"
#include "HttpModule.h"
#include "Interfaces/IHttpRequest.h"
#include "Interfaces/IHttpResponse.h"

struct FAssetInfo
{
    FString Name;
    FString Filename;
    int32 Id;
    int64 Size;
};

class ASSETLIBRARY_API SAssetLibraryWidget : public SCompoundWidget
{
public:
    SLATE_BEGIN_ARGS(SAssetLibraryWidget)
    {}
    SLATE_END_ARGS()

    void Construct(const FArguments& InArgs);

private:
    // UI Event Handlers
    FReply OnSettingsClicked();
    FReply OnRefreshClicked();
    FReply OnSearchClicked();
    void OnSearchTextCommitted(const FText& Text, ETextCommit::Type CommitType);
    FReply OnImportAsset(int32 AssetId);

    // HTTP Request Handlers
    void RefreshAssets();
    void SearchAssets(const FString& SearchTerm);
    void OnAssetsReceived(FHttpRequestPtr Request, FHttpResponsePtr Response, bool bWasSuccessful);
    void OnAssetDownloaded(FHttpRequestPtr Request, FHttpResponsePtr Response, bool bWasSuccessful, int32 AssetId);

    // UI Creation
    void CreateAssetWidget(const FAssetInfo& Asset);

    // Utilities
    FString FormatFileSize(int64 Size);
    void LoadConfiguration();
    void SaveConfiguration();

    // UI Components
    TSharedPtr<SEditableTextBox> SearchTextBox;
    TSharedPtr<SScrollBox> AssetScrollBox;
    TSharedPtr<STextBlock> StatusTextBlock;

    // Data
    TArray<FAssetInfo> Assets;
    FString ServerUrl;
};