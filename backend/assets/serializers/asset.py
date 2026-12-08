from rest_framework import serializers

from assets.choices import VALUE_SOURCE_CHOICES
from assets.models import (
    Asset,
    AssetChainDeployment,
)


class AssetChainDeploymentSerializer(serializers.ModelSerializer):

    class Meta:
        model = AssetChainDeployment
        fields = ("uuid", "chain", "contract_address", "decimals", "is_active")
        read_only_fields = ("uuid",)


class AssetSerializer(serializers.ModelSerializer):

    asset_type_display = serializers.SerializerMethodField()
    chain = serializers.SerializerMethodField()
    contract_address = serializers.SerializerMethodField()
    chain_deployments = AssetChainDeploymentSerializer(many=True, read_only=True)
    value_source = serializers.ChoiceField(choices=VALUE_SOURCE_CHOICES, read_only=True)
    current_price = serializers.DecimalField(
        source="valuation_price", max_digits=40, decimal_places=18, allow_null=True, read_only=True
    )

    def get_chain(self, obj) -> str | None:
        dep = self._single_active_deployment(obj)
        return dep.chain if dep else None

    def get_contract_address(self, obj) -> str | None:
        dep = self._single_active_deployment(obj)
        return dep.contract_address if dep else None

    @staticmethod
    def _single_active_deployment(obj):
        deployments = [row for row in obj.chain_deployments.all() if row.is_active]
        return deployments[0] if len(deployments) == 1 else None

    def get_asset_type_display(self, obj) -> str:
        type_mapping = {
            "native_crypto": "Crypto",
            "stablecoin": "Stablecoin",
            "token": "Token",
            "tokenized_security": "Tokenized Security",
            "tokenized_rwa": "Tokenized RWA",
            "synthetic": "Synthetic",
        }
        return type_mapping.get(obj.asset_type, obj.asset_type.replace("_", " ").title())

    class Meta:
        model = Asset
        fields = (
            "uuid",
            "symbol",
            "name",
            "asset_type",
            "asset_type_display",
            "chain",
            "contract_address",
            "decimals",
            "chain_deployments",
            "current_price",
            "price_currency",
            "value_source",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "uuid",
            "asset_type_display",
            "current_price",
            "created_at",
            "updated_at",
        )


class ExchangeRateResponseSerializer(serializers.Serializer):
    base_currency = serializers.CharField()
    target_currency = serializers.CharField()
    rate = serializers.CharField()
