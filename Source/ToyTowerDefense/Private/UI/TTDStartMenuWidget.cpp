#include "UI/TTDStartMenuWidget.h"

#include "Blueprint/WidgetTree.h"
#include "Components/Border.h"
#include "Components/SizeBox.h"
#include "Components/TextBlock.h"
#include "Components/VerticalBox.h"
#include "Components/VerticalBoxSlot.h"
#include "TTDMenuPlayerController.h"
#include "UI/TTDActionButtonWidget.h"
#include "UI/TTDUIStyle.h"

void UTTDStartMenuWidget::NativeOnInitialized()
{
	Super::NativeOnInitialized();

	UBorder* Root = WidgetTree->ConstructWidget<UBorder>(UBorder::StaticClass());
	TTDUIStyle::ApplyScreenBackground(Root, ETTDScreenBackground::Start, FMargin(32.0f));
	Root->SetHorizontalAlignment(HAlign_Center);
	Root->SetVerticalAlignment(VAlign_Center);

	USizeBox* HeroBounds = WidgetTree->ConstructWidget<USizeBox>(USizeBox::StaticClass());
	HeroBounds->SetWidthOverride(700.0f);
	HeroBounds->SetHeightOverride(420.0f);
	Root->AddChild(HeroBounds);

	UBorder* HeroPanel = WidgetTree->ConstructWidget<UBorder>(UBorder::StaticClass());
	TTDUIStyle::ApplyPanel(HeroPanel, FLinearColor(0.188f, 0.149f, 0.114f, 0.84f), FMargin(48.0f, 38.0f));
	HeroBounds->AddChild(HeroPanel);

	UVerticalBox* Box = WidgetTree->ConstructWidget<UVerticalBox>(UVerticalBox::StaticClass());
	HeroPanel->AddChild(Box);
	WidgetTree->RootWidget = Root;

	UTextBlock* Title = WidgetTree->ConstructWidget<UTextBlock>(UTextBlock::StaticClass());
	Title->SetText(FText::FromString(TEXT("玩具塔防")));
	TTDUIStyle::ApplyText(Title, 64, TTDUIStyle::Cream(), ETextJustify::Center, false);

	UVerticalBoxSlot* TitleSlot = Box->AddChildToVerticalBox(Title);
	TitleSlot->SetHorizontalAlignment(HAlign_Center);
	TitleSlot->SetPadding(FMargin(0.0f, 30.0f, 0.0f, 18.0f));

	UTextBlock* Subtitle = WidgetTree->ConstructWidget<UTextBlock>(UTextBlock::StaticClass());
	Subtitle->SetText(FText::FromString(TEXT("组装、守护、打开下一只玩具盒")));
	TTDUIStyle::ApplyText(Subtitle, 26, FLinearColor(0.92f, 0.86f, 0.72f, 1.0f), ETextJustify::Center, false);

	UVerticalBoxSlot* SubtitleSlot = Box->AddChildToVerticalBox(Subtitle);
	SubtitleSlot->SetHorizontalAlignment(HAlign_Center);
	SubtitleSlot->SetPadding(FMargin(0.0f, 0.0f, 0.0f, 48.0f));

	UTTDActionButtonWidget* StartButton = WidgetTree->ConstructWidget<UTTDActionButtonWidget>(UTTDActionButtonWidget::StaticClass());
	FSimpleDelegate StartDelegate;
	StartDelegate.BindUObject(this, &UTTDStartMenuWidget::HandleStartClicked);
	StartButton->Configure(FText::FromString(TEXT("开始游戏")), true, StartDelegate, ETTDActionButtonVariant::Primary);

	UVerticalBoxSlot* ButtonSlot = Box->AddChildToVerticalBox(StartButton);
	ButtonSlot->SetHorizontalAlignment(HAlign_Center);
}

void UTTDStartMenuWidget::NativeConstruct()
{
	Super::NativeConstruct();
	TTDUIStyle::ResetFadeIn(this, EntranceElapsed);
}

void UTTDStartMenuWidget::NativeTick(const FGeometry& MyGeometry, const float InDeltaTime)
{
	Super::NativeTick(MyGeometry, InDeltaTime);
	TTDUIStyle::TickFadeIn(this, EntranceElapsed, InDeltaTime);
}

void UTTDStartMenuWidget::HandleStartClicked()
{
	if (ATTDMenuPlayerController* Controller = GetOwningPlayer<ATTDMenuPlayerController>())
	{
		Controller->ShowMainScreen();
	}
}
