#include "Misc/AutomationTest.h"

#include "Engine/DataTable.h"
#include "TTDBattleTypes.h"
#include "TTDDeveloperSettings.h"
#include "TTDGameplayTags.h"
#include "TTDObjectPoolTypes.h"
#include "TTDTypes.h"

#if WITH_DEV_AUTOMATION_TESTS

IMPLEMENT_SIMPLE_AUTOMATION_TEST(
	FTTDDeveloperSettingsTests,
	"ToyTowerDefense.Settings.DeveloperSettings",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)

bool FTTDDeveloperSettingsTests::RunTest(const FString& Parameters)
{
	const UTTDDeveloperSettings* Settings = GetDefault<UTTDDeveloperSettings>();
	TestNotNull(TEXT("developer settings are registered"), Settings);

	TestTrue(TEXT("parts data table slot is configured by gameplay tag"), Settings->GameplayTagDataTables.Contains(TAG_TTD_DataTable_Research_Parts));
	TestTrue(TEXT("diagrams data table slot is configured by gameplay tag"), Settings->GameplayTagDataTables.Contains(TAG_TTD_DataTable_Research_Diagrams));
	TestTrue(TEXT("toy boxes data table slot is configured by gameplay tag"), Settings->GameplayTagDataTables.Contains(TAG_TTD_DataTable_Research_ToyBoxes));
	TestTrue(TEXT("object pool data table slot is configured by gameplay tag"), Settings->GameplayTagDataTables.Contains(TAG_TTD_DataTable_ObjectPool_Definitions));
	TestTrue(TEXT("battle levels data table slot is configured by gameplay tag"), Settings->GameplayTagDataTables.Contains(TAG_TTD_DataTable_Battle_Levels));
	TestTrue(TEXT("battle waves data table slot is configured by gameplay tag"), Settings->GameplayTagDataTables.Contains(TAG_TTD_DataTable_Battle_Waves));
	TestTrue(TEXT("battle enemies data table slot is configured by gameplay tag"), Settings->GameplayTagDataTables.Contains(TAG_TTD_DataTable_Battle_Enemies));
	TestTrue(TEXT("battle friendly units data table slot is configured by gameplay tag"), Settings->GameplayTagDataTables.Contains(TAG_TTD_DataTable_Battle_FriendlyUnits));
	TestTrue(TEXT("battle buildings data table slot is configured by gameplay tag"), Settings->GameplayTagDataTables.Contains(TAG_TTD_DataTable_Battle_Buildings));
	TestTrue(TEXT("battle toy box rewards data table slot is configured by gameplay tag"), Settings->GameplayTagDataTables.Contains(TAG_TTD_DataTable_Battle_ToyBoxRewards));
	TestTrue(TEXT("battle height effects data table slot is configured by gameplay tag"), Settings->GameplayTagDataTables.Contains(TAG_TTD_DataTable_Battle_HeightEffects));
	TestEqual(TEXT("crafting queue capacity comes from settings"), Settings->CraftingQueueMaxSlots, 5);
	TestEqual(TEXT("research autosave interval comes from settings"), Settings->ResearchAutoSaveIntervalSeconds, 5.0f);
	TestEqual(TEXT("research UI refresh interval comes from settings"), Settings->ResearchUIRefreshIntervalSeconds, 1.0f);
	TestEqual(TEXT("research collection columns come from settings"), Settings->ResearchCollectionColumns, 5);
	TestEqual(TEXT("default selected toy box comes from settings"), Settings->DefaultSelectedToyBoxId, FName(TEXT("BasicToyBox")));
	TestEqual(TEXT("default battle level id comes from settings"), Settings->DefaultBattleLevelId, FName(TEXT("PrototypeBattle")));
	TestEqual(TEXT("battle victory return delay comes from settings"), Settings->BattleVictoryReturnDelaySeconds, 5.0f);
	TestFalse(TEXT("battle test cheat button is hidden by default"), Settings->bShowBattleTestCheatButton);
	TestTrue(TEXT("start screen background is configured"), !Settings->StartScreenBackground.IsNull());
	TestTrue(TEXT("main menu background is configured"), !Settings->MainMenuBackground.IsNull());
	TestTrue(TEXT("battle menu background is configured"), !Settings->BattleMenuBackground.IsNull());

	int32 StartingBasicToyBoxCount = 0;
	for (const FTTDNameStack& Stack : Settings->DefaultStartingToyBoxInventory)
	{
		if (Stack.Id == TEXT("BasicToyBox"))
		{
			StartingBasicToyBoxCount += Stack.Count;
		}
	}
	TestEqual(TEXT("new saves receive one basic toy box"), StartingBasicToyBoxCount, 1);
	TestTrue(TEXT("new saves do not receive starting parts"), Settings->DefaultStartingPartInventory.IsEmpty());

	auto TestConfiguredTable = [this, Settings](const TCHAR* Label, const FGameplayTag Tag, const UScriptStruct* ExpectedRowStruct)
	{
		UDataTable* Table = Settings->GetDataTableForTag(Tag);
		TestNotNull(FString::Printf(TEXT("%s table loads"), Label), Table);
		if (!Table)
		{
			return;
		}

		TestEqual(FString::Printf(TEXT("%s table uses expected row struct"), Label), Table->GetRowStruct(), ExpectedRowStruct);
		TestTrue(FString::Printf(TEXT("%s table contains at least one row"), Label), !Table->GetRowMap().IsEmpty());
	};

	TestConfiguredTable(TEXT("research parts"), TAG_TTD_DataTable_Research_Parts, FTTDPartDefinition::StaticStruct());
	TestConfiguredTable(TEXT("research diagrams"), TAG_TTD_DataTable_Research_Diagrams, FTTDDiagramDefinition::StaticStruct());
	TestConfiguredTable(TEXT("research toy boxes"), TAG_TTD_DataTable_Research_ToyBoxes, FTTDToyBoxDefinition::StaticStruct());
	TestConfiguredTable(TEXT("object pool"), TAG_TTD_DataTable_ObjectPool_Definitions, FTTDObjectPoolDefinition::StaticStruct());
	TestConfiguredTable(TEXT("battle levels"), TAG_TTD_DataTable_Battle_Levels, FTTDBattleLevelDefinition::StaticStruct());
	TestConfiguredTable(TEXT("battle waves"), TAG_TTD_DataTable_Battle_Waves, FTTDWaveDefinition::StaticStruct());
	TestConfiguredTable(TEXT("battle enemies"), TAG_TTD_DataTable_Battle_Enemies, FTTDEnemyDefinition::StaticStruct());
	TestConfiguredTable(TEXT("battle friendly units"), TAG_TTD_DataTable_Battle_FriendlyUnits, FTTDFriendlyUnitDefinition::StaticStruct());
	TestConfiguredTable(TEXT("battle buildings"), TAG_TTD_DataTable_Battle_Buildings, FTTDBuildingDefinition::StaticStruct());
	TestConfiguredTable(TEXT("battle toy box rewards"), TAG_TTD_DataTable_Battle_ToyBoxRewards, FTTDToyBoxRewardDefinition::StaticStruct());
	TestConfiguredTable(TEXT("battle height effects"), TAG_TTD_DataTable_Battle_HeightEffects, FTTDBattleHeightEffectDefinition::StaticStruct());

	if (UDataTable* LevelTable = Settings->GetDataTableForTag(TAG_TTD_DataTable_Battle_Levels))
	{
		TestNotNull(TEXT("default battle level row exists in configured level table"), LevelTable->FindRow<FTTDBattleLevelDefinition>(Settings->DefaultBattleLevelId, TEXT("DeveloperSettings test")));
	}
	TestNotNull(TEXT("start screen background asset loads"), Settings->StartScreenBackground.LoadSynchronous());
	TestNotNull(TEXT("main menu background asset loads"), Settings->MainMenuBackground.LoadSynchronous());
	TestNotNull(TEXT("battle menu background asset loads"), Settings->BattleMenuBackground.LoadSynchronous());

	return true;
}

#endif
