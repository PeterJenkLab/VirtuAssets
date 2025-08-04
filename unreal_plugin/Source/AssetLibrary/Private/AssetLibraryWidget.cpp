#include "AssetLibraryWidget.h"
#include "Widgets/Layout/SBorder.h"
#include "Widgets/Layout/SScrollBox.h"
#include "Widgets/Layout/SGridPanel.h"
#include "Widgets/Text/STextBlock.h"
#include "Widgets/Input/SButton.h"
#include "Widgets/Input/SEditableTextBox.h"
#include "Widgets/Input/SComboBox.h"
#include "Widgets/Images/SImage.h"
#include "EditorStyleSet.h"
#include "HttpModule.h"
#include "Interfaces/IHttpRequest.h"
#include "Interfaces/IHttpResponse.h"
#include "Engine/Engine.h"
#include "AssetRegistryModule.h"
#include "ContentBrowserModule.h"
#include "IContentBrowserSingleton.h"
#include "EditorAssetLibrary.h"
#include "Misc/MessageDialog.h"
#include "HAL/PlatformFilemanager.h"
#include "GenericPlatform/GenericPlatformFile.h"
#include "Misc/FileHelper.h"
#include "Dom/JsonObject.h"
#include "Serialization/JsonSerializer.h"
#include "Serialization/JsonWriter.h"

#define LOCTEXT_NAMESPACE "SAssetLibraryWidget"

void SAssetLibraryWidget::Construct(const FArguments& InArgs)
{
    // Initialize default server URL
    ServerUrl = TEXT("https://your-replit-app.replit.app");
    
    LoadConfiguration();

    ChildSlot
    [
        SNew(SBorder)
        .BorderImage(FEditorStyle::GetBrush("Menu.Background"))
        .Padding(10)
        [
            SNew(SVerticalBox)
            
            // Header
            + SVerticalBox::Slot()
            .AutoHeight()
            .Padding(0, 0, 0, 10)
            [
                SNew(SHorizontalBox)
                
                // Title
                + SHorizontalBox::Slot()
                .FillWidth(1.0f)
                [
                    SNew(STextBlock)
                    .Text(LOCTEXT("AssetLibraryTitle", "Asset Library"))
                    .Font(FEditorStyle::GetFontStyle("DetailsView.CategoryFontStyle"))
                ]
                
                // Settings Button
                + SHorizontalBox::Slot()
                .AutoWidth()
                [
                    SNew(SButton)
                    .Text(LOCTEXT("Settings", "Settings"))
                    .OnClicked(this, &SAssetLibraryWidget::OnSettingsClicked)
                ]
                
                // Refresh Button
                + SHorizontalBox::Slot()
                .AutoWidth()
                .Padding(5, 0, 0, 0)
                [
                    SNew(SButton)
                    .Text(LOCTEXT("Refresh", "Refresh"))
                    .OnClicked(this, &SAssetLibraryWidget::OnRefreshClicked)
                ]
            ]
            
            // Search Bar
            + SVerticalBox::Slot()
            .AutoHeight()
            .Padding(0, 0, 0, 10)
            [
                SNew(SHorizontalBox)
                
                + SHorizontalBox::Slot()
                .FillWidth(1.0f)
                [
                    SAssignNew(SearchTextBox, SEditableTextBox)
                    .HintText(LOCTEXT("SearchHint", "Search assets..."))
                    .OnTextCommitted(this, &SAssetLibraryWidget::OnSearchTextCommitted)
                ]
                
                + SHorizontalBox::Slot()
                .AutoWidth()
                .Padding(5, 0, 0, 0)
                [
                    SNew(SButton)
                    .Text(LOCTEXT("Search", "Search"))
                    .OnClicked(this, &SAssetLibraryWidget::OnSearchClicked)
                ]
            ]
            
            // Asset List
            + SVerticalBox::Slot()
            .FillHeight(1.0f)
            [
                SAssignNew(AssetScrollBox, SScrollBox)
                .Orientation(Orient_Vertical)
            ]
            
            // Status Text
            + SVerticalBox::Slot()
            .AutoHeight()
            .Padding(0, 10, 0, 0)
            [
                SAssignNew(StatusTextBlock, STextBlock)
                .Text(LOCTEXT("Ready", "Ready"))
            ]
        ]
    ];

    // Load assets on startup
    RefreshAssets();
}

FReply SAssetLibraryWidget::OnSettingsClicked()
{
    // Create settings dialog
    TSharedPtr<SWindow> SettingsWindow = SNew(SWindow)
        .Title(LOCTEXT("SettingsTitle", "Asset Library Settings"))
        .SizingRule(ESizingRule::UserSized)
        .ClientSize(FVector2D(400, 200))
        .IsTopmostWindow(true);

    TSharedPtr<SEditableTextBox> ServerUrlTextBox;

    SettingsWindow->SetContent(
        SNew(SBorder)
        .Padding(10)
        [
            SNew(SVerticalBox)
            
            + SVerticalBox::Slot()
            .AutoHeight()
            .Padding(0, 0, 0, 10)
            [
                SNew(STextBlock)
                .Text(LOCTEXT("ServerUrlLabel", "Server URL:"))
            ]
            
            + SVerticalBox::Slot()
            .AutoHeight()
            .Padding(0, 0, 0, 20)
            [
                SAssignNew(ServerUrlTextBox, SEditableTextBox)
                .Text(FText::FromString(ServerUrl))
            ]
            
            + SVerticalBox::Slot()
            .AutoHeight()
            [
                SNew(SHorizontalBox)
                
                + SHorizontalBox::Slot()
                .FillWidth(1.0f)
                
                + SHorizontalBox::Slot()
                .AutoWidth()
                [
                    SNew(SButton)
                    .Text(LOCTEXT("Save", "Save"))
                    .OnClicked_Lambda([this, ServerUrlTextBox, SettingsWindow]()
                    {
                        ServerUrl = ServerUrlTextBox->GetText().ToString();
                        SaveConfiguration();
                        SettingsWindow->RequestDestroyWindow();
                        return FReply::Handled();
                    })
                ]
                
                + SHorizontalBox::Slot()
                .AutoWidth()
                .Padding(10, 0, 0, 0)
                [
                    SNew(SButton)
                    .Text(LOCTEXT("Cancel", "Cancel"))
                    .OnClicked_Lambda([SettingsWindow]()
                    {
                        SettingsWindow->RequestDestroyWindow();
                        return FReply::Handled();
                    })
                ]
            ]
        ]
    );

    FSlateApplication::Get().AddWindow(SettingsWindow.ToSharedRef());
    
    return FReply::Handled();
}

FReply SAssetLibraryWidget::OnRefreshClicked()
{
    RefreshAssets();
    return FReply::Handled();
}

FReply SAssetLibraryWidget::OnSearchClicked()
{
    FString SearchTerm = SearchTextBox->GetText().ToString();
    SearchAssets(SearchTerm);
    return FReply::Handled();
}

void SAssetLibraryWidget::OnSearchTextCommitted(const FText& Text, ETextCommit::Type CommitType)
{
    if (CommitType == ETextCommit::OnEnter)
    {
        OnSearchClicked();
    }
}

void SAssetLibraryWidget::RefreshAssets()
{
    StatusTextBlock->SetText(LOCTEXT("Loading", "Loading assets..."));
    
    FHttpRequestRef Request = FHttpModule::Get().CreateRequest();
    Request->OnProcessRequestComplete().BindSP(this, &SAssetLibraryWidget::OnAssetsReceived);
    Request->SetURL(ServerUrl + TEXT("/api/models"));
    Request->SetVerb(TEXT("GET"));
    Request->SetHeader(TEXT("Content-Type"), TEXT("application/json"));
    Request->ProcessRequest();
}

void SAssetLibraryWidget::SearchAssets(const FString& SearchTerm)
{
    StatusTextBlock->SetText(LOCTEXT("Searching", "Searching assets..."));
    
    FHttpRequestRef Request = FHttpModule::Get().CreateRequest();
    Request->OnProcessRequestComplete().BindSP(this, &SAssetLibraryWidget::OnAssetsReceived);
    Request->SetURL(ServerUrl + TEXT("/api/models?search=") + FGenericPlatformHttp::UrlEncode(SearchTerm));
    Request->SetVerb(TEXT("GET"));
    Request->SetHeader(TEXT("Content-Type"), TEXT("application/json"));
    Request->ProcessRequest();
}

void SAssetLibraryWidget::OnAssetsReceived(FHttpRequestPtr Request, FHttpResponsePtr Response, bool bWasSuccessful)
{
    if (!bWasSuccessful || !Response.IsValid())
    {
        StatusTextBlock->SetText(LOCTEXT("ConnectionError", "Error: Could not connect to server"));
        return;
    }

    if (Response->GetResponseCode() != 200)
    {
        StatusTextBlock->SetText(FText::FromString(FString::Printf(TEXT("Error: Server returned %d"), Response->GetResponseCode())));
        return;
    }

    // Parse JSON response
    FString ResponseString = Response->GetContentAsString();
    TSharedPtr<FJsonObject> JsonObject;
    TSharedRef<TJsonReader<>> Reader = TJsonReaderFactory<>::Create(ResponseString);

    if (!FJsonSerializer::Deserialize(Reader, JsonObject) || !JsonObject.IsValid())
    {
        StatusTextBlock->SetText(LOCTEXT("ParseError", "Error: Could not parse server response"));
        return;
    }

    // Clear existing assets
    AssetScrollBox->ClearChildren();
    Assets.Empty();

    // Parse assets array
    const TArray<TSharedPtr<FJsonValue>>* AssetsArray;
    if (JsonObject->TryGetArrayField(TEXT("assets"), AssetsArray) || JsonObject->TryGetArrayField(TEXT("models"), AssetsArray))
    {
        for (const TSharedPtr<FJsonValue>& AssetValue : *AssetsArray)
        {
            TSharedPtr<FJsonObject> AssetObject = AssetValue->AsObject();
            if (AssetObject.IsValid())
            {
                FAssetInfo Asset;
                Asset.Name = AssetObject->GetStringField(TEXT("name"));
                Asset.Filename = AssetObject->GetStringField(TEXT("filename"));
                Asset.Id = AssetObject->GetIntegerField(TEXT("id"));
                Asset.Size = AssetObject->GetIntegerField(TEXT("size"));
                
                Assets.Add(Asset);
                CreateAssetWidget(Asset);
            }
        }
    }

    StatusTextBlock->SetText(FText::FromString(FString::Printf(TEXT("Loaded %d assets"), Assets.Num())));
}

void SAssetLibraryWidget::CreateAssetWidget(const FAssetInfo& Asset)
{
    AssetScrollBox->AddSlot()
    .Padding(0, 2)
    [
        SNew(SBorder)
        .BorderImage(FEditorStyle::GetBrush("DetailsView.CategoryMiddle"))
        .Padding(5)
        [
            SNew(SHorizontalBox)
            
            // Asset Info
            + SHorizontalBox::Slot()
            .FillWidth(1.0f)
            [
                SNew(SVerticalBox)
                
                + SVerticalBox::Slot()
                .AutoHeight()
                [
                    SNew(STextBlock)
                    .Text(FText::FromString(Asset.Name))
                    .Font(FEditorStyle::GetFontStyle("BoldFont"))
                ]
                
                + SVerticalBox::Slot()
                .AutoHeight()
                [
                    SNew(STextBlock)
                    .Text(FText::FromString(FString::Printf(TEXT("%s (%s)"), *Asset.Filename, *FormatFileSize(Asset.Size))))
                    .Font(FEditorStyle::GetFontStyle("SmallFont"))
                ]
            ]
            
            // Import Button
            + SHorizontalBox::Slot()
            .AutoWidth()
            [
                SNew(SButton)
                .Text(LOCTEXT("Import", "Import"))
                .OnClicked(this, &SAssetLibraryWidget::OnImportAsset, Asset.Id)
            ]
        ]
    ];
}

FReply SAssetLibraryWidget::OnImportAsset(int32 AssetId)
{
    StatusTextBlock->SetText(LOCTEXT("Importing", "Importing asset..."));
    
    FHttpRequestRef Request = FHttpModule::Get().CreateRequest();
    Request->OnProcessRequestComplete().BindSP(this, &SAssetLibraryWidget::OnAssetDownloaded, AssetId);
    Request->SetURL(ServerUrl + TEXT("/api/models/") + FString::FromInt(AssetId) + TEXT("/download"));
    Request->SetVerb(TEXT("GET"));
    Request->ProcessRequest();
    
    return FReply::Handled();
}

void SAssetLibraryWidget::OnAssetDownloaded(FHttpRequestPtr Request, FHttpResponsePtr Response, bool bWasSuccessful, int32 AssetId)
{
    if (!bWasSuccessful || !Response.IsValid() || Response->GetResponseCode() != 200)
    {
        StatusTextBlock->SetText(LOCTEXT("DownloadError", "Error: Could not download asset"));
        return;
    }

    // Find asset info
    FAssetInfo* AssetInfo = Assets.FindByPredicate([AssetId](const FAssetInfo& Asset) {
        return Asset.Id == AssetId;
    });

    if (!AssetInfo)
    {
        StatusTextBlock->SetText(LOCTEXT("AssetNotFound", "Error: Asset not found"));
        return;
    }

    // Save file to temp directory
    FString TempDir = FPaths::ProjectIntermediateDir() / TEXT("AssetLibrary");
    FString TempFilePath = TempDir / AssetInfo->Filename;
    
    IPlatformFile& PlatformFile = FPlatformFileManager::Get().GetPlatformFile();
    if (!PlatformFile.DirectoryExists(*TempDir))
    {
        PlatformFile.CreateDirectoryTree(*TempDir);
    }

    if (!FFileHelper::SaveArrayToFile(Response->GetContent(), *TempFilePath))
    {
        StatusTextBlock->SetText(LOCTEXT("SaveError", "Error: Could not save file"));
        return;
    }

    // Import the asset into Unreal
    FString AssetPath = TEXT("/Game/ImportedAssets/") + FPaths::GetBaseFilename(AssetInfo->Filename);
    
    if (UEditorAssetLibrary::DoesAssetExist(AssetPath))
    {
        // Asset already exists, ask user
        EAppReturnType::Type Result = FMessageDialog::Open(
            EAppMsgType::YesNo,
            FText::FromString(FString::Printf(TEXT("Asset '%s' already exists. Overwrite?"), *AssetInfo->Name))
        );
        
        if (Result != EAppReturnType::Yes)
        {
            StatusTextBlock->SetText(LOCTEXT("ImportCancelled", "Import cancelled"));
            return;
        }
    }

    // Import the file
    UObject* ImportedAsset = UEditorAssetLibrary::ImportAsset(TempFilePath, AssetPath);
    
    if (ImportedAsset)
    {
        StatusTextBlock->SetText(FText::FromString(FString::Printf(TEXT("Successfully imported '%s'"), *AssetInfo->Name)));
        
        // Open in content browser
        TArray<FString> AssetPaths;
        AssetPaths.Add(AssetPath);
        
        FContentBrowserModule& ContentBrowserModule = FModuleManager::LoadModuleChecked<FContentBrowserModule>("ContentBrowser");
        ContentBrowserModule.Get().SyncBrowserToAssets(AssetPaths);
    }
    else
    {
        StatusTextBlock->SetText(LOCTEXT("ImportFailed", "Error: Import failed"));
    }

    // Clean up temp file
    PlatformFile.DeleteFile(*TempFilePath);
}

FString SAssetLibraryWidget::FormatFileSize(int64 Size)
{
    if (Size < 1024)
        return FString::Printf(TEXT("%lld B"), Size);
    else if (Size < 1024 * 1024)
        return FString::Printf(TEXT("%.1f KB"), Size / 1024.0);
    else if (Size < 1024 * 1024 * 1024)
        return FString::Printf(TEXT("%.1f MB"), Size / (1024.0 * 1024.0));
    else
        return FString::Printf(TEXT("%.1f GB"), Size / (1024.0 * 1024.0 * 1024.0));
}

void SAssetLibraryWidget::LoadConfiguration()
{
    FString ConfigPath = FPaths::ProjectConfigDir() / TEXT("AssetLibraryConfig.ini");
    
    if (FPaths::FileExists(ConfigPath))
    {
        FString ConfigContent;
        if (FFileHelper::LoadFileToString(ConfigContent, *ConfigPath))
        {
            TArray<FString> Lines;
            ConfigContent.ParseIntoArrayLines(Lines);
            
            for (const FString& Line : Lines)
            {
                if (Line.StartsWith(TEXT("ServerUrl=")))
                {
                    ServerUrl = Line.Mid(10);
                }
            }
        }
    }
}

void SAssetLibraryWidget::SaveConfiguration()
{
    FString ConfigPath = FPaths::ProjectConfigDir() / TEXT("AssetLibraryConfig.ini");
    FString ConfigContent = FString::Printf(TEXT("ServerUrl=%s\n"), *ServerUrl);
    
    FFileHelper::SaveStringToFile(ConfigContent, *ConfigPath);
}

#undef LOCTEXT_NAMESPACE