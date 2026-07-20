#pragma once

#include "CoreMinimal.h"
#include "Engine/DataTable.h"
#include "Engine/DeveloperSettings.h"
#include "GameplayTagContainer.h"
#include "TTDTypes.h"
#include "TTDDeveloperSettings.generated.h"

class UTexture2D;

UCLASS(Config = Game, DefaultConfig, meta = (DisplayName = "Toy Tower Defense"))
class TOYTOWERDEFENSE_API UTTDDeveloperSettings : public UDeveloperSettings
{
	GENERATED_BODY()

public:
	UTTDDeveloperSettings();

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "Data Tables", meta = (Categories = "TTD.DataTable"))
	TMap<FGameplayTag, TSoftObjectPtr<UDataTable>> GameplayTagDataTables;

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "Research", meta = (ClampMin = "1"))
	int32 CraftingQueueMaxSlots = 5;

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "Research", meta = (ClampMin = "0.1"))
	float ResearchAutoSaveIntervalSeconds = 5.0f;

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "Research|UI", meta = (ClampMin = "0.1"))
	float ResearchUIRefreshIntervalSeconds = 1.0f;

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "Research|UI", meta = (ClampMin = "1"))
	int32 ResearchCollectionColumns = 5;

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "Research|UI")
	FName DefaultSelectedToyBoxId = TEXT("BasicToyBox");

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "Save")
	FString SaveSlotName = TEXT("ToyTowerDefenseResearch");

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "Research|Defaults")
	TArray<FName> DefaultUnlockedDiagramIds;

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "Research|Defaults")
	TArray<FName> DefaultUnlockedToyBoxIds;

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "Research|Defaults")
	TArray<FName> DefaultUnlockedPartIds;

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "Research|Defaults")
	TArray<FTTDNameStack> DefaultStartingPartInventory;

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "Research|Defaults")
	TArray<FTTDNameStack> DefaultStartingToyBoxInventory;

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "Battle")
	FName DefaultBattleLevelId = TEXT("PrototypeBattle");

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "Battle", meta = (ClampMin = "0.0"))
	float BattleVictoryReturnDelaySeconds = 5.0f;

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "Battle|Debug")
	bool bShowBattleTestCheatButton = false;

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "UI|Backgrounds")
	TSoftObjectPtr<UTexture2D> StartScreenBackground;

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "UI|Backgrounds")
	TSoftObjectPtr<UTexture2D> MainMenuBackground;

	UPROPERTY(Config, EditAnywhere, BlueprintReadOnly, Category = "UI|Backgrounds")
	TSoftObjectPtr<UTexture2D> BattleMenuBackground;

	UFUNCTION(BlueprintPure, Category = "Toy Tower Defense|Settings")
	UDataTable* GetDataTableForTag(FGameplayTag DataTableTag) const;
};
