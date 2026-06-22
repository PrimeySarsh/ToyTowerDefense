#pragma once

#include "CoreMinimal.h"
#include "Battle/TTDBattleTargetInterface.h"
#include "GameFramework/Actor.h"
#include "TTDBattleTypes.h"
#include "TTDPooledObjectInterface.h"
#include "TTDBattleFriendlyUnitActor.generated.h"

class ATTDBattleBuildingActor;
class ATTDBattleEnemyActor;
class UMaterialInterface;
class UStaticMeshComponent;
class UTTDBattleWorldSubsystem;

UCLASS(Blueprintable)
class TOYTOWERDEFENSE_API ATTDBattleFriendlyUnitActor : public AActor, public ITTDBattleTargetInterface, public ITTDPooledObjectInterface
{
	GENERATED_BODY()

public:
	ATTDBattleFriendlyUnitActor();

	virtual void Tick(float DeltaSeconds) override;
	virtual void OnConstruction(const FTransform& Transform) override;

	void InitializeFriendlyUnit(
		const FTTDFriendlyUnitDefinition& Definition,
		ATTDBattleBuildingActor* InOwningBuilding,
		const FVector& InHomeLocation,
		int32 InBattleInstanceId);

	UFUNCTION(BlueprintPure, Category = "Toy Tower Defense|Battle")
	FName GetFriendlyUnitId() const { return FriendlyUnitId; }

	UFUNCTION(BlueprintPure, Category = "Toy Tower Defense|Battle")
	FText GetDisplayName() const { return DisplayName; }

	UFUNCTION(BlueprintPure, Category = "Toy Tower Defense|Battle")
	float GetCurrentHealth() const { return CurrentHealth; }

	UFUNCTION(BlueprintPure, Category = "Toy Tower Defense|Battle")
	float GetMaxHealth() const { return MaxHealth; }

	UFUNCTION(BlueprintPure, Category = "Toy Tower Defense|Battle")
	ATTDBattleBuildingActor* GetOwningBuilding() const { return OwningBuilding.Get(); }

	UFUNCTION(BlueprintPure, Category = "Toy Tower Defense|Battle")
	bool IsAlive() const { return CurrentHealth > 0.0f; }

	virtual FVector GetBattleTargetLocation_Implementation() const override;
	virtual bool IsBattleTargetAlive_Implementation() const override;
	virtual void ApplyBattleDamage_Implementation(float Damage, UObject* DamageSource) override;

	virtual void OnPoolCreated_Implementation(UObject* PoolOwner) override;
	virtual void OnAcquireFromPool_Implementation(const FTransform& SpawnTransform, UObject* RequestContext) override;
	virtual void OnReleaseToPool_Implementation() override;

private:
	UPROPERTY(VisibleAnywhere, Category = "Toy Tower Defense|Battle")
	TObjectPtr<USceneComponent> SceneRoot;

	UPROPERTY(VisibleAnywhere, Category = "Toy Tower Defense|Battle")
	TObjectPtr<UStaticMeshComponent> VisualMesh;

	UPROPERTY(EditDefaultsOnly, Category = "Toy Tower Defense|Battle", meta = (AllowPrivateAccess = "true"))
	TObjectPtr<UMaterialInterface> VisualMaterial;

	UPROPERTY(Transient)
	TWeakObjectPtr<ATTDBattleBuildingActor> OwningBuilding;

	FName FriendlyUnitId;
	FText DisplayName;
	float MaxHealth = 35.0f;
	float CurrentHealth = 35.0f;
	float MoveSpeed = 180.0f;
	float AttackDamage = 4.0f;
	float AttackRange = 90.0f;
	float AttackInterval = 1.0f;
	float AggroRange = 450.0f;
	float LeashRange = 700.0f;
	float AttackAccumulator = 0.0f;
	FVector HomeLocation = FVector::ZeroVector;
	TArray<FTTDBattleStatusEffect> AttackStatusEffects;
	int32 BattleInstanceId = INDEX_NONE;

	void MoveAndAttack(float DeltaSeconds, UTTDBattleWorldSubsystem& BattleSubsystem);
	ATTDBattleEnemyActor* FindEngagementTarget(const UTTDBattleWorldSubsystem& BattleSubsystem) const;
	void MoveToward(const FVector& Destination, float DeltaSeconds);
	void RefreshVisualState();
	void ApplyVisualMaterial();
};
