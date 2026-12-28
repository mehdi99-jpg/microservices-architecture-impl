package net.mhyndi.billingservice.web;

public record CreateBillRequest(Long customerId, Long productId, int quantity) {
}
