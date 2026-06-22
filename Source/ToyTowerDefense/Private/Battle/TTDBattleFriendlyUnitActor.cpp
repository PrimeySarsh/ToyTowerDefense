#include "Battle/TTDBattleFriendlyUnitActor.h"

#include "Battle/TTDBattleBuildingActor.h"
#include "Battle/TTDBattleEnemyActor.h"
#include "Components/SceneComponent.h"
#include "Components/StaticMeshComponent.h"
#include "TTDBattleWorldSubsystem.h"
#include "UObject/ConstructorHelpers.h"

ATTDBattleFriendlyUnitActor::ATTDBattleFriendlyUnitActor()
{
	PrimaryActorTick.bCanEverTick = true;

	SceneRoot = CreateDefaultSubobject<USceneComponent>(TEXT("SceneRoot"));
	RootComponent = SceneRoot;

	VisualMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("VisualMesh"));
	VisualMesh->SetupAttachment(SceneRoot);
	VisualMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	VisualMesh->SetRelativeLocation(FVector(0.0f, 0.0f, 45.0f));
	VisualMesh->SetRelativeScale3D(FVector(0.45f, 0.45f, 0.9f));

	static ConstructorHelpers::FObjectFinder<UStaticMesh> FriendlyUnitMeshAsset(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	if (FriendlyUnitMeshAsset.Succeeded())
	{
		VisualMesh->SetStaticMesh(FriendlyUnitMeshAsset.Object);
	}
}

void ATTDBattleFriendlyUnitActor::OnConstruction(const FTransform& Transform)
{
	Super::OnConstruction(Transform);
	ApplyVisualMaterial();
}

void ATTDBattleFriendlyUnitActor::Tick(const float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);

	if (!IsAlive() || DeltaSeconds <= 0.0f)
	{
		return;
	}

	UTTDBattleWorldSubsystem* BattleSubsystem = GetWorld() ? GetWorld()->GetSubsystem<UTTDBattleWorldSubsystem>() : nullptr;
	if (!BattleSubsystem || !BattleSubsystem->IsBattleInstanceCurrent(BattleInstanceId))
	{
		return;
	}

	MoveAndAttack(DeltaSeconds, *BattleSubsystem);
}

void ATTDBattleFriendlyUnitActor::InitializeFriendlyUnit(
	const FTTDFriendlyUnitDefinition& Definition,
	ATTDBattleBuildingActor* InOwningBuilding,
	const FVector& InHomeLocation,
	const int32 InBattleInstanceId)
{
	FriendlyUnitId = Definition.FriendlyUnitId;
	DisplayName = Definition.DisplayName;
	MaxHealth = FMath::Max(1.0f, Definition.MaxHealth);
	CurrentHealth = MaxHealth;
	MoveSpeed = FMath::Max(0.0f, Definition.MoveSpeed);
	AttackDamage = FMath::Max(0.0f, Definition.AttackDamage);
	AttackRange = FMath::Max(0.0f, Definition.AttackRange);
	AttackInterval = FMath::Max(0.01f, Definition.AttackInterval);
	AggroRange = FMath::Max(0.0f, Definition.AggroRange);
	LeashRange = FMath::Max(0.0f, Definition.LeashRange);
	AttackStatusEffects = Definition.AttackStatusEffects;
	OwningBuilding = InOwningBuilding;
	HomeLocation = InHomeLocation;
	AttackAccumulator = AttackInterval;
	BattleInstanceId = InBattleInstanceId;
	RefreshVisualState();
}

FVector ATTDBattleFriendlyUnitActor::GetBattleTargetLocation_Implementation() const
{
	return GetActorLocation();
}

bool ATTDBattleFriendlyUnitActor::IsBattleTargetAlive_Implementation() const
{
	return IsAlive();
}

void ATTDBattleFriendlyUnitActor::ApplyBattleDamage_Implementation(const float Damage, UObject* DamageSource)
{
	if (Damage <= 0.0f || !IsAlive())
	{
		return;
	}

	CurrentHealth = FMath::Max(0.0f, CurrentHealth - Damage);
	if (!IsAlive())
	{
		if (UTTDBattleWorldSubsystem* BattleSubsystem = GetWorld() ? GetWorld()->GetSubsystem<UTTDBattleWorldSubsystem>() : nullptr)
		{
			BattleSubsystem->HandleFriendlyUnitDestroyed(this);
		}
	}
}

void ATTDBattleFriendlyUnitActor::OnPoolCreated_Implementation(UObject* PoolOwner)
{
	SetActorTickEnabled(false);
}

void ATTDBattleFriendlyUnitActor::OnAcquireFromPool_Implementation(const FTransform& SpawnTransform, UObject* RequestContext)
{
	SetActorTickEnabled(true);
	RefreshVisualState();
}

void ATTDBattleFriendlyUnitActor::OnReleaseToPool_Implementation()
{
	SetActorTickEnabled(false);
	OwningBuilding.Reset();
	FriendlyUnitId = NAME_None;
	DisplayName = FText::GetEmpty();
	CurrentHealth = 0.0f;
	AttackAccumulator = 0.0f;
	HomeLocation = FVector::ZeroVector;
	AttackStatusEffects.Reset();
	BattleInstanceId = INDEX_NONE;
}

void ATTDBattleFriendlyUnitActor::MoveAndAttack(const float DeltaSeconds, UTTDBattleWorldSubsystem& BattleSubsystem)
{
	ATTDBattleEnemyActor* Target = FindEngagementTarget(BattleSubsystem);
	if (!Target)
	{
		if (FVector::DistSquared2D(GetActorLocation(), HomeLocation) > FMath::Square(10.0f))
		{
			MoveToward(HomeLocation, DeltaSeconds);
		}
		return;
	}

	const FVector ToTarget = Target->GetActorLocation() - GetActorLocation();
	const float Distance = ToTarget.Size2D();
	if (Distance > AttackRange)
	{
		MoveToward(Target->GetActorLocation(), DeltaSeconds);
		return;
	}

	AttackAccumulator += DeltaSeconds;
	if (AttackAccumulator < AttackInterval)
	{
		return;
	}

	AttackAccumulator = 0.0f;
	Target->ApplyDamage(AttackDamage, this);
	if (Target->IsAlive())
	{
		Target->ApplyStatusEffects(AttackStatusEffects);
	}
}

ATTDBattleEnemyActor* ATTDBattleFriendlyUnitActor::FindEngagementTarget(const UTTDBattleWorldSubsystem& BattleSubsystem) const
{
	if (AggroRange <= 0.0f)
	{
		return nullptr;
	}

	ATTDBattleEnemyActor* Target = BattleSubsystem.FindNearestEnemy(GetActorLocation(), AggroRange);
	if (!Target || LeashRange <= 0.0f)
	{
		return Target;
	}

	return FVector::DistSquared2D(Target->GetActorLocation(), HomeLocation) <= FMath::Square(LeashRange)
		? Target
		: nullptr;
}

void ATTDBattleFriendlyUnitActor::MoveToward(const FVector& Destination, const float DeltaSeconds)
{
	if (MoveSpeed <= 0.0f)
	{
		return;
	}

	const FVector ToDestination = Destination - GetActorLocation();
	const float Distance = ToDestination.Size2D();
	if (Distance <= KINDA_SMALL_NUMBER)
	{
		return;
	}

	const FVector Direction = ToDestination.GetSafeNormal2D();
	const float Step = FMath::Min(Distance, MoveSpeed * DeltaSeconds);
	AddActorWorldOffset(Direction * Step, true);
}

void ATTDBattleFriendlyUnitActor::RefreshVisualState()
{
	SetActorHiddenInGame(false);
	SetActorEnableCollision(true);

	if (VisualMesh)
	{
		VisualMesh->SetVisibility(true, true);
		VisualMesh->SetHiddenInGame(false, true);
		ApplyVisualMaterial();
	}
}

void ATTDBattleFriendlyUnitActor::ApplyVisualMaterial()
{
	if (VisualMesh && VisualMaterial)
	{
		VisualMesh->SetMaterial(0, VisualMaterial);
	}
}
